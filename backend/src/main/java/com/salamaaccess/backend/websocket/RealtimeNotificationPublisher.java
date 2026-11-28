package com.salamaaccess.backend.websocket;

import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;

@Component
public class RealtimeNotificationPublisher {

    public static final String GLOBAL_TOPIC = "/topic/emergencies";
    public static final String INCIDENT_TOPIC = "/topic/incidents/%d";
    public static final String BUILDING_INCIDENTS_TOPIC = "/topic/buildings/%d/incidents";
    public static final String USER_QUEUE = "/queue/notifications";

    private final SimpMessagingTemplate messagingTemplate;

    public RealtimeNotificationPublisher(SimpMessagingTemplate messagingTemplate) {
        this.messagingTemplate = messagingTemplate;
    }

    public void publishGlobal(Object payload) {
        messagingTemplate.convertAndSend(GLOBAL_TOPIC, payload);
    }

    public void publishToIncident(Long incidentId, Object payload) {
        messagingTemplate.convertAndSend(INCIDENT_TOPIC.formatted(incidentId), payload);
    }

    public void publishToBuilding(Long buildingId, Object payload) {
        messagingTemplate.convertAndSend(BUILDING_INCIDENTS_TOPIC.formatted(buildingId), payload);
    }

    public void publishToUser(String username, Object payload) {
        messagingTemplate.convertAndSendToUser(username, USER_QUEUE, payload);
    }
}
