package com.evently.backend.event;

import com.evently.backend.admin.PlatformSettingsService;
import com.evently.backend.event.dto.EventResponse;
import com.evently.backend.registration.RegistrationRepository;
import com.evently.backend.registration.RegistrationStatus;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.Arrays;
import java.util.List;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.mockito.Mockito.*;

class EventServiceTest {

    private final EventRepository eventRepository = mock(EventRepository.class);
    private final RegistrationRepository registrationRepository = mock(RegistrationRepository.class);
    private final PlatformSettingsService platformSettingsService = mock(PlatformSettingsService.class);
    private final EventService eventService = new EventService(
            eventRepository, registrationRepository, platformSettingsService
    );

    @Test
    void getAllPublishedBatchesRegistrationCountsAndDefaultsMissingCountsToZero() {
        when(platformSettingsService.getEnabledCategories())
                .thenReturn(Set.of(EventCategory.TECHNOLOGY));
        Event first = event(1L);
        Event second = event(2L);
        Event third = event(3L);
        when(eventRepository.findByStatusOrderByStartDateTimeAsc(EventStatus.PUBLISHED))
                .thenReturn(List.of(first, second, third));

        RegistrationRepository.EventTicketTotal firstTotal = mock(RegistrationRepository.EventTicketTotal.class);
        when(firstTotal.getEventId()).thenReturn(1L);
        when(firstTotal.getRegisteredCount()).thenReturn(4L);
        RegistrationRepository.EventTicketTotal thirdTotal = mock(RegistrationRepository.EventTicketTotal.class);
        when(thirdTotal.getEventId()).thenReturn(3L);
        when(thirdTotal.getRegisteredCount()).thenReturn(2L);
        when(registrationRepository.sumTicketsByEventIdsAndStatus(
                List.of(1L, 2L, 3L),
                RegistrationStatus.CONFIRMED
        )).thenReturn(List.of(firstTotal, thirdTotal));

        List<EventResponse> result = eventService.getAllPublished(null);

        assertEquals(List.of(4L, 0L, 2L), result.stream().map(EventResponse::registeredCount).toList());
        verify(registrationRepository).sumTicketsByEventIdsAndStatus(
                List.of(1L, 2L, 3L),
                RegistrationStatus.CONFIRMED
        );
        verify(registrationRepository, never()).sumTicketsByEventIdAndStatus(anyLong(), any());
    }

    @Test
    void getAllPublishedSkipsRegistrationQueryWhenThereAreNoEvents() {
        when(platformSettingsService.getEnabledCategories())
                .thenReturn(Set.of(EventCategory.TECHNOLOGY));
        when(eventRepository.findByStatusOrderByStartDateTimeAsc(EventStatus.PUBLISHED))
                .thenReturn(List.of());

        assertEquals(List.of(), eventService.getAllPublished(null));

        verifyNoInteractions(registrationRepository);
    }

    @Test
    void getAllPublishedHidesEventsInDisabledCategories() {
        when(platformSettingsService.getEnabledCategories())
                .thenReturn(Set.of(EventCategory.MUSIC));
        Event disabled = event(1L);
        Event enabled = event(2L);
        when(disabled.getCategory()).thenReturn(EventCategory.TECHNOLOGY);
        when(enabled.getCategory()).thenReturn(EventCategory.MUSIC);
        when(eventRepository.findByStatusOrderByStartDateTimeAsc(EventStatus.PUBLISHED))
                .thenReturn(List.of(disabled, enabled));
        when(registrationRepository.sumTicketsByEventIdsAndStatus(
                List.of(2L), RegistrationStatus.CONFIRMED
        )).thenReturn(List.of());

        List<EventResponse> result = eventService.getAllPublished(null);

        assertEquals(List.of(2L), result.stream().map(EventResponse::id).toList());
        verify(registrationRepository).sumTicketsByEventIdsAndStatus(
                List.of(2L), RegistrationStatus.CONFIRMED
        );
    }

    @Test
    void eventResponseIncludesThePersistedTicketPrice() {
        Event event = event(4L);
        when(event.getTicketPrice()).thenReturn(new BigDecimal("19.95"));
        when(registrationRepository.sumTicketsByEventIdAndStatus(
                4L, RegistrationStatus.CONFIRMED
        )).thenReturn(0L);

        EventResponse response = eventService.toResponse(event);

        assertEquals(new BigDecimal("19.95"), response.ticketPrice());
    }

    @Test
    void eventResponseDoesNotExposeOrganizerEmail() {
        assertFalse(Arrays.stream(EventResponse.class.getRecordComponents())
                .anyMatch(component -> component.getName().equals("organizerEmail")));
    }

    private Event event(Long id) {
        Event event = mock(Event.class);
        when(event.getId()).thenReturn(id);
        when(event.getCapacity()).thenReturn(10);
        when(event.getCategory()).thenReturn(EventCategory.TECHNOLOGY);
        return event;
    }
}
