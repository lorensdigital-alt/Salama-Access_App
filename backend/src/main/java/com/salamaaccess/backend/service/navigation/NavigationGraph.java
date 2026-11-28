package com.salamaaccess.backend.service.navigation;

import com.salamaaccess.backend.entity.NavigationEdge;
import com.salamaaccess.backend.entity.NavigationNode;
import com.salamaaccess.backend.service.HashUtil;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Immutable in-memory adjacency view of one plan version. Edges are ordered by
 * edge id and then neighbour id so every search and hash is deterministic.
 */
public record NavigationGraph(
        Long floorPlanId,
        Map<Long, NavigationNode> nodes,
        Map<Long, NavigationEdge> edges,
        Map<Long, List<NavigationEdge>> adjacency
) {
    public static NavigationGraph of(Long floorPlanId, List<NavigationNode> nodes, List<NavigationEdge> edges) {
        Map<Long, NavigationNode> nodeMap = new LinkedHashMap<>();
        nodes.stream().sorted(Comparator.comparing(node -> node.getId() == null ? Long.MAX_VALUE : node.getId()))
                .forEach(node -> nodeMap.put(node.getId(), node));
        Map<Long, NavigationEdge> edgeMap = new LinkedHashMap<>();
        edges.stream().sorted(Comparator.comparing(edge -> edge.getId() == null ? Long.MAX_VALUE : edge.getId()))
                .forEach(edge -> edgeMap.put(edge.getId(), edge));
        Map<Long, List<NavigationEdge>> adjacency = new LinkedHashMap<>();
        nodeMap.keySet().forEach(id -> adjacency.put(id, List.of()));
        for (NavigationEdge edge : edgeMap.values()) {
            if (edge.getFromNode() == null || edge.getToNode() == null) {
                continue;
            }
            Long from = edge.getFromNode().getId();
            Long to = edge.getToNode().getId();
            if (!nodeMap.containsKey(from) || !nodeMap.containsKey(to)) {
                continue;
            }
            append(adjacency, from, edge);
            if (edge.isBidirectional()) {
                append(adjacency, to, edge);
            }
        }
        adjacency.replaceAll((key, value) -> List.copyOf(value));
        return new NavigationGraph(floorPlanId, Map.copyOf(nodeMap), Map.copyOf(edgeMap), Map.copyOf(adjacency));
    }

    private static void append(Map<Long, List<NavigationEdge>> adjacency, Long nodeId, NavigationEdge edge) {
        List<NavigationEdge> current = new ArrayList<>(adjacency.getOrDefault(nodeId, List.of()));
        current.add(edge);
        current.sort(Comparator.comparingLong((NavigationEdge e) -> e.getId() == null ? Long.MAX_VALUE : e.getId())
                .thenComparingLong(e -> neighbourId(e, nodeId) == null ? Long.MAX_VALUE : neighbourId(e, nodeId)));
        adjacency.put(nodeId, List.copyOf(current));
    }

    private static Long neighbourId(NavigationEdge edge, Long nodeId) {
        Long from = edge.getFromNode().getId();
        Long to = edge.getToNode().getId();
        if (nodeId.equals(from)) {
            return to;
        }
        if (nodeId.equals(to)) {
            return from;
        }
        return null;
    }

    /** Canonical graph serialization. It does not include timestamps or generated UUIDs. */
    public String canonicalHash() {
        StringBuilder builder = new StringBuilder();
        nodes.values().stream()
                .sorted(Comparator.comparingLong(node -> node.getId() == null ? Long.MAX_VALUE : node.getId()))
                .forEach(node -> builder.append("N|").append(node.getId())
                        .append('|').append(node.getLabel())
                        .append('|').append(node.getNodeType())
                        .append('|').append(node.getRelativeX())
                        .append('|').append(node.getRelativeY())
                        .append('|').append(node.isTraversable())
                        .append('|').append(node.isWheelchairAccessible())
                        .append('|').append(node.isStepFree())
                        .append('|').append(node.isRequiresAssistance())
                        .append('|').append(node.getVerificationStatus())
                        .append('|').append(node.getApprovalStatus())
                        .append('|').append(node.getHazardStatus())
                        .append('\n'));
        edges.values().stream()
                .sorted(Comparator.comparingLong(edge -> edge.getId() == null ? Long.MAX_VALUE : edge.getId()))
                .forEach(edge -> builder.append("E|").append(edge.getId())
                        .append('|').append(edge.getFromNode().getId())
                        .append('|').append(edge.getToNode().getId())
                        .append('|').append(edge.getDistanceMeters())
                        .append('|').append(edge.getConnectionType())
                        .append('|').append(edge.isBidirectional())
                        .append('|').append(edge.isWheelchairAccessible())
                        .append('|').append(edge.isStepFree())
                        .append('|').append(edge.isRequiresAssistance())
                        .append('|').append(edge.getVerificationStatus())
                        .append('|').append(edge.getApprovalStatus())
                        .append('|').append(edge.getHazardStatus())
                        .append('\n'));
        return HashUtil.sha256(builder.toString());
    }
}
