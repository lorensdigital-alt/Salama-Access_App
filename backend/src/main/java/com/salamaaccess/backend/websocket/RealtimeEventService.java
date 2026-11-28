package com.salamaaccess.backend.websocket;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;

/**
 * Publishes realtime notifications as Spring application events. The bridge
 * converts them to WebSocket messages only after the initiating transaction
 * commits, so clients never receive a change that was rolled back.
 */
@Service
public class RealtimeEventService {

    private final ApplicationEventPublisher applicationEventPublisher;

    public RealtimeEventService(ApplicationEventPublisher applicationEventPublisher) {
        this.applicationEventPublisher = applicationEventPublisher;
    }

    public void publish(RealtimeEvent event) {
        applicationEventPublisher.publishEvent(event);
    }
}
