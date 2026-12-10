package com.evently.backend.ticket;

import com.evently.backend.event.Event;
import com.evently.backend.event.EventService;
import com.evently.backend.registration.Registration;
import com.evently.backend.registration.RegistrationRepository;
import com.evently.backend.registration.RegistrationStatus;
import com.evently.backend.user.User;
import com.evently.backend.user.UserRepository;
import com.evently.backend.user.UserRole;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.Base64;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class EventTicketServiceTest {

    private EventTicketRepository ticketRepository;
    private RegistrationRepository registrationRepository;
    private EventTicketService ticketService;
    private Registration registration;
    private EventService eventService;
    private UserRepository userRepository;
    private final TicketTokenCryptography cryptography =
            new TicketTokenCryptography(Base64.getEncoder().encodeToString(new byte[32]));

    @BeforeEach
    void setUp() {
        ticketRepository = mock(EventTicketRepository.class);
        registrationRepository = mock(RegistrationRepository.class);
        eventService = mock(EventService.class);
        userRepository = mock(UserRepository.class);
        registration = mock(Registration.class);
        when(registration.getId()).thenReturn(71L);
        when(registration.getTicketCount()).thenReturn(3);
        when(registration.getStatus()).thenReturn(RegistrationStatus.CONFIRMED);
        when(registration.getEvent()).thenReturn(mock(Event.class));
        when(registrationRepository.findByIdWithLock(71L)).thenReturn(Optional.of(registration));
        when(ticketRepository.countByRegistrationAndStatus(71L, EventTicketStatus.ACTIVE)).thenReturn(0L);
        when(ticketRepository.countByRegistrationAndStatus(71L, EventTicketStatus.CHECKED_IN)).thenReturn(0L);
        ticketService = new EventTicketService(
                ticketRepository,
                registrationRepository,
                eventService,
                cryptography,
                userRepository
        );
    }

    @Test
    void issuesExactlyOneUniqueTokenPerRegisteredSeatAndStoresOnlyHashesAndCiphertext() {
        List<EventTicket> savedTickets = new ArrayList<>();
        when(ticketRepository.saveAll(anyList())).thenAnswer(invocation -> {
            savedTickets.addAll(invocation.getArgument(0));
            return savedTickets;
        });

        assertEquals(3, ticketService.issueTicketsForConfirmation(registration));
        assertEquals(3, savedTickets.size());
        List<String> tokens = savedTickets.stream()
                .map(ticket -> cryptography.decrypt(ticket.getTicketTokenCiphertext()))
                .toList();
        assertEquals(3, new HashSet<>(tokens).size());
        for (int i = 0; i < savedTickets.size(); i++) {
            assertEquals(cryptography.hash(tokens.get(i)), savedTickets.get(i).getTicketTokenHash());
            assertNotEquals(tokens.get(i), savedTickets.get(i).getTicketTokenHash());
            assertNotEquals(tokens.get(i), savedTickets.get(i).getTicketTokenCiphertext());
        }
    }

    @Test
    void backfillIssuanceDoesNotDuplicateActiveOrCheckedInSeats() {
        when(ticketRepository.countByRegistrationAndStatus(71L, EventTicketStatus.ACTIVE)).thenReturn(2L);
        when(ticketRepository.countByRegistrationAndStatus(71L, EventTicketStatus.CHECKED_IN)).thenReturn(1L);

        assertEquals(0, ticketService.issueTicketsForConfirmation(registration));
        verify(ticketRepository, never()).saveAll(anyList());
    }

    @Test
    void reactivationVoidsPriorCodesAndIssuesFreshTickets() {
        EventTicket previous = new EventTicket(registration, mock(Event.class), "old-hash", "old-ciphertext");
        when(ticketRepository.findByRegistration_Id(71L)).thenReturn(List.of(previous));
        when(ticketRepository.saveAll(anyList())).thenAnswer(invocation -> invocation.getArgument(0));

        ticketService.replaceTicketsForReactivation(registration);

        assertEquals(EventTicketStatus.VOID, previous.getStatus());
        verify(ticketRepository, times(2)).saveAll(anyList());
    }

    @Test
    void ticketLookupDoesNotRevealAnotherAccountsTicket() {
        User otherUser = mock(User.class);
        when(otherUser.getId()).thenReturn(22L);
        when(otherUser.getRole()).thenReturn(UserRole.USER);
        when(ticketRepository.findByIdAndRegistration_AttendeeUser_Id(501L, 22L))
                .thenReturn(Optional.empty());

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> ticketService.getMyTicket(501L, otherUser)
        );

        assertEquals(HttpStatus.NOT_FOUND, exception.getStatusCode());
    }

    @Test
    void validCheckInIsSingleUseAndSecondAttemptReportsAlreadyCheckedIn() {
        Event event = mock(Event.class);
        when(event.getId()).thenReturn(44L);
        when(event.getTitle()).thenReturn("Owned event");
        User organizerUser = mock(User.class);
        when(organizerUser.getId()).thenReturn(8L);
        Registration confirmedRegistration = mock(Registration.class);
        when(confirmedRegistration.getId()).thenReturn(71L);
        when(confirmedRegistration.getStatus()).thenReturn(RegistrationStatus.CONFIRMED);
        when(confirmedRegistration.getAttendeeName()).thenReturn("Authorized attendee");
        String token = cryptography.generateToken();
        EventTicket ticket = new EventTicket(
                confirmedRegistration,
                event,
                cryptography.hash(token),
                cryptography.encrypt(token)
        );
        ReflectionTestUtils.setField(ticket, "id", 501L);
        when(eventService.findAndVerifyOwnership(organizerUser, 44L)).thenReturn(event);
        when(ticketRepository.findLookupByTokenHash(cryptography.hash(token)))
                .thenReturn(Optional.of(lookup(501L, 71L, 44L)));
        when(registrationRepository.findByIdWithLock(71L)).thenReturn(Optional.of(confirmedRegistration));
        when(ticketRepository.findByIdWithLock(501L)).thenReturn(Optional.of(ticket));
        when(userRepository.getReferenceById(8L)).thenReturn(organizerUser);

        var first = ticketService.checkIn(44L, token, organizerUser);
        var second = ticketService.checkIn(44L, token, organizerUser);

        assertTrue(first.accepted());
        assertEquals(EventTicketStatus.CHECKED_IN, first.status());
        assertFalse(second.accepted());
        assertEquals("Authorized attendee", second.attendeeName());
        assertEquals(first.checkedInAt(), second.checkedInAt());
        verify(ticketRepository, times(1)).save(ticket);
    }

    @Test
    void cancelledRegistrationTicketIsRejectedWithoutAttendeeDetails() {
        Event event = mock(Event.class);
        when(event.getId()).thenReturn(44L);
        User organizerUser = mock(User.class);
        when(organizerUser.getId()).thenReturn(8L);
        Registration cancelledRegistration = mock(Registration.class);
        when(cancelledRegistration.getId()).thenReturn(71L);
        when(cancelledRegistration.getStatus()).thenReturn(RegistrationStatus.CANCELLED);
        String token = cryptography.generateToken();
        EventTicket ticket = new EventTicket(
                cancelledRegistration,
                event,
                cryptography.hash(token),
                cryptography.encrypt(token)
        );
        ReflectionTestUtils.setField(ticket, "id", 501L);
        when(eventService.findAndVerifyOwnership(organizerUser, 44L)).thenReturn(event);
        when(ticketRepository.findLookupByTokenHash(cryptography.hash(token)))
                .thenReturn(Optional.of(lookup(501L, 71L, 44L)));
        when(registrationRepository.findByIdWithLock(71L)).thenReturn(Optional.of(cancelledRegistration));
        when(ticketRepository.findByIdWithLock(501L)).thenReturn(Optional.of(ticket));

        var response = ticketService.checkIn(44L, token, organizerUser);

        assertFalse(response.accepted());
        assertNull(response.attendeeName());
        assertEquals(EventTicketStatus.VOID, response.status());
    }

    @Test
    void eventOwnershipIsCheckedBeforeLookingUpTicketToken() {
        User otherOrganizer = mock(User.class);
        ResponseStatusException forbidden = new ResponseStatusException(HttpStatus.FORBIDDEN);
        when(eventService.findAndVerifyOwnership(otherOrganizer, 44L)).thenThrow(forbidden);

        assertThrows(ResponseStatusException.class, () -> ticketService.checkIn(44L, "forged-token", otherOrganizer));
        verify(ticketRepository, never()).findLookupByTokenHash(anyString());
    }

    @Test
    void forgedTokenDoesNotMatchARealTicket() {
        Event event = mock(Event.class);
        when(event.getId()).thenReturn(44L);
        User organizerUser = mock(User.class);
        when(eventService.findAndVerifyOwnership(organizerUser, 44L)).thenReturn(event);
        when(ticketRepository.findLookupByTokenHash(cryptography.hash("forged-token")))
                .thenReturn(Optional.empty());

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> ticketService.checkIn(44L, "forged-token", organizerUser)
        );

        assertEquals(HttpStatus.NOT_FOUND, exception.getStatusCode());
    }

    @Test
    void ticketCannotBeUsedForAnotherEvent() {
        Event event = mock(Event.class);
        when(event.getId()).thenReturn(44L);
        User organizerUser = mock(User.class);
        when(eventService.findAndVerifyOwnership(organizerUser, 45L)).thenReturn(event);
        when(ticketRepository.findLookupByTokenHash(cryptography.hash("real-token")))
                .thenReturn(Optional.of(lookup(501L, 71L, 44L)));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> ticketService.checkIn(45L, "real-token", organizerUser)
        );

        assertEquals(HttpStatus.NOT_FOUND, exception.getStatusCode());
        verify(registrationRepository, never()).findByIdWithLock(anyLong());
    }

    @Test
    void verifyTicketReportsValidCancelledAlreadyCheckedInAndWrongEventWithoutMutating() {
        Event event = mock(Event.class);
        when(event.getId()).thenReturn(44L);
        when(event.getTitle()).thenReturn("Cloud Summit");
        User organizerUser = mock(User.class);
        when(eventService.findAndVerifyOwnership(organizerUser, 44L)).thenReturn(event);
        when(eventService.findAndVerifyOwnership(organizerUser, 45L)).thenReturn(event);

        Registration confirmedReg = mock(Registration.class);
        when(confirmedReg.getStatus()).thenReturn(RegistrationStatus.CONFIRMED);
        when(confirmedReg.getAttendeeName()).thenReturn("Nimal Perera");

        EventTicket validTicket = new EventTicket(confirmedReg, event, cryptography.hash("valid-token"), "cipher");
        ReflectionTestUtils.setField(validTicket, "id", 501L);
        when(ticketRepository.findLookupByTokenHash(cryptography.hash("valid-token")))
                .thenReturn(Optional.of(lookup(501L, 71L, 44L)));
        when(ticketRepository.findById(501L)).thenReturn(Optional.of(validTicket));

        var validRes = ticketService.verifyTicket(44L, "valid-token", organizerUser);
        assertTrue(validRes.accepted());
        assertEquals(EventTicketStatus.ACTIVE, validRes.status());
        assertEquals("Nimal Perera", validRes.attendeeName());
        verify(ticketRepository, never()).save(any());

        // Wrong event
        var wrongEventRes = ticketService.verifyTicket(45L, "valid-token", organizerUser);
        assertFalse(wrongEventRes.accepted());
        assertTrue(wrongEventRes.message().toLowerCase().contains("different event"));

        // Cancelled (VOID)
        validTicket.setStatus(EventTicketStatus.VOID);
        var voidRes = ticketService.verifyTicket(44L, "valid-token", organizerUser);
        assertFalse(voidRes.accepted());
        assertEquals(EventTicketStatus.VOID, voidRes.status());

        // Already checked in
        validTicket.setStatus(EventTicketStatus.CHECKED_IN);
        var checkedInRes = ticketService.verifyTicket(44L, "valid-token", organizerUser);
        assertFalse(checkedInRes.accepted());
        assertEquals(EventTicketStatus.CHECKED_IN, checkedInRes.status());
    }

    private EventTicketRepository.TicketLookup lookup(Long id, Long registrationId, Long eventId) {
        return new EventTicketRepository.TicketLookup() {
            @Override
            public Long getId() {
                return id;
            }

            @Override
            public Long getRegistrationId() {
                return registrationId;
            }

            @Override
            public Long getEventId() {
                return eventId;
            }
        };
    }
}
