package com.evently.backend.ticket;

import com.evently.backend.ticket.dto.CheckInRequest;
import com.evently.backend.user.AuthHelper;
import com.evently.backend.user.User;
import com.evently.backend.user.UserRole;
import com.evently.backend.user.UserSession;
import com.evently.backend.user.UserSessionRepository;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class EventTicketControllerTest {

    @Test
    void regularUserCannotCallOrganizerCheckInEndpoint() {
        User regularUser = new User("Attendee", "attendee@example.test", "hash", UserRole.USER);
        UserSession session = new UserSession(
                "user-session-token",
                regularUser,
                LocalDateTime.now().plusHours(1)
        );
        UserSessionRepository sessionRepository = mock(UserSessionRepository.class);
        when(sessionRepository.findByToken("user-session-token")).thenReturn(Optional.of(session));
        AuthHelper authHelper = new AuthHelper(sessionRepository);
        EventTicketService ticketService = mock(EventTicketService.class);
        EventTicketController controller = new EventTicketController(ticketService, authHelper);
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.addHeader("Authorization", "Bearer user-session-token");

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> controller.checkIn(44L, new CheckInRequest("opaque-token"), request)
        );

        assertEquals(HttpStatus.FORBIDDEN, exception.getStatusCode());
        ResponseStatusException verifyException = assertThrows(
                ResponseStatusException.class,
                () -> controller.verifyTicket(44L, new CheckInRequest("opaque-token"), request)
        );
        assertEquals(HttpStatus.FORBIDDEN, verifyException.getStatusCode());
        verifyNoInteractions(ticketService);
    }
}
