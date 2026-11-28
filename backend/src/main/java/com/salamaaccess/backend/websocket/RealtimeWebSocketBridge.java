package com.salamaaccess.backend.websocket;

import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

@Component
public class RealtimeWebSocketBridge {

    private final RealtimeNotificationPublisher publisher;

    public RealtimeWebSocketBridge(RealtimeNotificationPublisher publisher) {
        this.publisher = publisher;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void onRealtimeEvent(RealtimeEvent event) {
        publisher.publishGlobal(event);
        if (event.incidentId() != null) {
            publisher.publishToIncident(event.incidentId(), event);
        }
        if (event.buildingId() != null) {
            publisher.publishToBuilding(event.buildingId(), event);
        }
    }
}
