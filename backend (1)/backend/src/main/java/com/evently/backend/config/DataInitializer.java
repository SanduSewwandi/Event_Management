package com.evently.backend.config;

import com.evently.backend.event.Event;
import com.evently.backend.event.EventCategory;
import com.evently.backend.event.EventRepository;
import com.evently.backend.event.EventStatus;
import com.evently.backend.event.EventType;
import com.evently.backend.user.User;
import com.evently.backend.user.UserRepository;
import com.evently.backend.user.UserRole;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.LocalDateTime;

@Configuration
public class DataInitializer {

    @Bean
    public CommandLineRunner initData(
            UserRepository userRepository,
            EventRepository eventRepository,
            PasswordEncoder passwordEncoder
    ) {
        return args -> {
            // 1. Seed Regular Demo User
            String demoEmail = "demo@evently.com";
            User demoUser = userRepository.findByEmailIgnoreCase(demoEmail).orElse(null);
            if (demoUser == null) {
                demoUser = new User(
                        "Alex Morgan",
                        demoEmail,
                        passwordEncoder.encode("Evently2026!"),
                        UserRole.USER
                );
                demoUser = userRepository.save(demoUser);
            }

            // 2. Seed Organizer User
            String organizerEmail = "organizer@evently.com";
            User organizerUser = userRepository.findByEmailIgnoreCase(organizerEmail).orElse(null);
            if (organizerUser == null) {
                organizerUser = new User(
                        "Sarah Jenkins (Organizer)",
                        organizerEmail,
                        passwordEncoder.encode("Evently2026!"),
                        UserRole.ORGANIZER
                );
                organizerUser = userRepository.save(organizerUser);
            } else if (!UserRole.ORGANIZER.equals(organizerUser.getRole())) {
                organizerUser.setRole(UserRole.ORGANIZER);
                organizerUser = userRepository.save(organizerUser);
            }

            // 3. Seed Admin User
            String adminEmail = "admin@evently.com";
            User adminUser = userRepository.findByEmailIgnoreCase(adminEmail).orElse(null);
            if (adminUser == null) {
                adminUser = new User(
                        "System Administrator",
                        adminEmail,
                        passwordEncoder.encode("Evently2026!"),
                        UserRole.ADMIN
                );
                userRepository.save(adminUser);
            } else if (!UserRole.ADMIN.equals(adminUser.getRole())) {
                adminUser.setRole(UserRole.ADMIN);
                userRepository.save(adminUser);
            }

            // 4. Update any existing events that lack an organizer or status
            for (Event event : eventRepository.findAll()) {
                boolean changed = false;
                if (event.getOrganizer() == null && organizerUser != null) {
                    event.setOrganizer(organizerUser);
                    changed = true;
                }
                if (event.getStatus() == null) {
                    event.setStatus(EventStatus.PUBLISHED);
                    changed = true;
                }
                if (event.getEventType() == null) {
                    event.setEventType(EventType.PHYSICAL);
                    changed = true;
                }
                if (changed) {
                    eventRepository.save(event);
                }
            }

            // 5. If no events exist yet, seed initial events
            if (eventRepository.count() == 0 && organizerUser != null) {
                LocalDateTime now = LocalDateTime.now();

                Event techSummit = new Event();
                techSummit.setTitle("Global AI & Cloud Summit 2026");
                techSummit.setDescription("Connect with top tech leaders, explore AI architectures, hands-on cloud labs, and breakthrough developer workflows.");
                techSummit.setStartDateTime(now.plusDays(10).withHour(9).withMinute(0));
                techSummit.setEndDateTime(now.plusDays(10).withHour(17).withMinute(0));
                techSummit.setLocation("Tech Innovation Center, San Francisco, CA");
                techSummit.setEventType(EventType.PHYSICAL);
                techSummit.setCategory(EventCategory.TECHNOLOGY);
                techSummit.setCapacity(250);
                techSummit.setStatus(EventStatus.PUBLISHED);
                techSummit.setOrganizer(organizerUser);
                techSummit.setPosterUrl("https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1200&q=80");
                eventRepository.save(techSummit);

                Event jazzFest = new Event();
                jazzFest.setTitle("Sunset Jazz & Acoustic Evening");
                jazzFest.setDescription("An intimate evening of live acoustic jazz and contemporary melodies under the open sky with award-winning instrumentalists.");
                jazzFest.setStartDateTime(now.plusDays(15).withHour(18).withMinute(30));
                jazzFest.setEndDateTime(now.plusDays(15).withHour(22).withMinute(0));
                jazzFest.setLocation("Highland Waterfront Amphitheater, Austin, TX");
                jazzFest.setEventType(EventType.PHYSICAL);
                jazzFest.setCategory(EventCategory.MUSIC);
                jazzFest.setCapacity(120);
                jazzFest.setStatus(EventStatus.PUBLISHED);
                jazzFest.setOrganizer(organizerUser);
                jazzFest.setPosterUrl("https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&w=1200&q=80");
                eventRepository.save(jazzFest);

                Event webWorkshop = new Event();
                webWorkshop.setTitle("Modern Full-Stack Architecture Workshop");
                webWorkshop.setDescription("Interactive online masterclass on building ultra-fast reactive microservices, clean APIs, and enterprise frontends.");
                webWorkshop.setStartDateTime(now.plusDays(5).withHour(14).withMinute(0));
                webWorkshop.setEndDateTime(now.plusDays(5).withHour(17).withMinute(30));
                webWorkshop.setLocation("Online Virtual Stage");
                webWorkshop.setEventType(EventType.ONLINE);
                webWorkshop.setOnlineMeetingLink("https://meet.evently.com/live-masterclass");
                webWorkshop.setCategory(EventCategory.EDUCATION);
                webWorkshop.setCapacity(500);
                webWorkshop.setStatus(EventStatus.PUBLISHED);
                webWorkshop.setOrganizer(organizerUser);
                webWorkshop.setPosterUrl("https://images.unsplash.com/photo-1524178232363-1fb2b075b655?auto=format&fit=crop&w=1200&q=80");
                eventRepository.save(webWorkshop);

                Event draftEvent = new Event();
                draftEvent.setTitle("Founders & Angel Investors Private Pitch Day");
                draftEvent.setDescription("Exclusive closed-door pitch session for early-stage B2B AI startups looking for seed and Series A syndicates.");
                draftEvent.setStartDateTime(now.plusDays(30).withHour(10).withMinute(0));
                draftEvent.setEndDateTime(now.plusDays(30).withHour(15).withMinute(0));
                draftEvent.setLocation("Venture Hub, New York, NY");
                draftEvent.setEventType(EventType.PHYSICAL);
                draftEvent.setCategory(EventCategory.BUSINESS);
                draftEvent.setCapacity(60);
                draftEvent.setStatus(EventStatus.DRAFT);
                draftEvent.setOrganizer(organizerUser);
                draftEvent.setPosterUrl("https://images.unsplash.com/photo-1515187029135-18ee286d815b?auto=format&fit=crop&w=1200&q=80");
                eventRepository.save(draftEvent);
            }
        };
    }
}
