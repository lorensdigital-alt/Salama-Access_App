package com.salamaaccess.backend.service.navigation;

import com.salamaaccess.backend.entity.NavigationEdge;
import com.salamaaccess.backend.entity.NavigationNode;
import com.salamaaccess.backend.enums.ConnectionType;
import com.salamaaccess.backend.enums.GuidanceOutcome;
import com.salamaaccess.backend.enums.NavigationNodeType;
import com.salamaaccess.backend.service.HashUtil;
import com.salamaaccess.backend.service.evacuation.EvacuationDecisionEngine;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.PriorityQueue;
import java.util.Set;

/**
 * Eligibility-first deterministic Dijkstra routing. Cost is distance only. Ties resolve by
 * edge-id sequence, then node-id sequence, so identical inputs always produce identical routes.
 */
@Service
public class EvacuationRoutingService {

    private final NavigationGraphService graphService;

    public EvacuationRoutingService(NavigationGraphService graphService) {
        this.graphService = graphService;
    }

    /** Finds the best eligible route from a resolved start node to any permitted destination. */
    public Result route(NavigationGraph graph, NavigationGraphService.RouteContext context,
                        Long startNodeId, Set<Long> targetNodeIds) {
        Objects.requireNonNull(graph, "graph");
        Objects.requireNonNull(context, "context");
        if (startNodeId == null || targetNodeIds == null || targetNodeIds.isEmpty()) {
            return Result.none("No resolved start node or eligible destination was supplied");
        }
        Map<Long, List<NavigationEdge>> adjacency = graphService.eligibleAdjacency(graph, context);
        if (!adjacency.containsKey(startNodeId)) {
            return Result.none("The start node is not an approved, traversable node in this plan version");
        }
        Set<Long> targets = new LinkedHashSet<>(targetNodeIds);
        if (targets.stream().noneMatch(adjacency::containsKey)) {
            return Result.none("No eligible destination exists in this plan version");
        }
        SearchResult search = dijkstra(adjacency, startNodeId, targets);
        if (search == null) {
            return Result.none("No eligible route exists after the safety filter");
        }
        List<Hop> hops = buildHops(search.edges, graph.nodes());
        double total = search.edges.stream().mapToDouble(edge -> edge.getDistanceMeters()).sum();
        NavigationNode destination = graph.nodes().get(search.destinationId);
        boolean accessible = hops.stream().allMatch(Hop::accessible)
                && pathNodesAccessible(search, graph.nodes());
        // A refuge node is only an assistance destination when it is the destination. Passing
        // through a refuge area on the way to an accessible exit remains an independent route.
        boolean requiresAssistance = hops.stream().anyMatch(Hop::requiresAssistance)
                || (destination != null && destination.isRequiresAssistance());
        Route route = new Route(startNodeId, search.destinationId, destination.getNodeType(),
                hops, total, routeHash(startNodeId, search), accessible, requiresAssistance,
                warnings(hops, accessible));
        return Result.found(route);
    }

    /** Returns summaries of the best eligible route to each candidate destination. */
    public List<EvacuationDecisionEngine.RouteSummary> summaries(
            NavigationGraph graph, NavigationGraphService.RouteContext context,
            Long startNodeId, Set<Long> targetNodeIds) {
        List<EvacuationDecisionEngine.RouteSummary> summaries = new ArrayList<>();
        if (startNodeId == null || targetNodeIds == null) {
            return List.of();
        }
        for (Long targetId : targetNodeIds) {
            Result result = route(graph, context, startNodeId, Set.of(targetId));
            if (result.found()) {
                Route route = result.route();
                summaries.add(new EvacuationDecisionEngine.RouteSummary(
                        route.targetNodeId(), route.destinationType(), route.totalDistanceMeters(),
                        route.accessible(), route.requiresAssistance()));
            }
        }
        return List.copyOf(summaries);
    }

    /** Approved destination node types for each supported outcome. */
    public Set<Long> candidateTargets(NavigationGraph graph, Set<NavigationNodeType> types) {
        Set<Long> ids = new LinkedHashSet<>();
        graph.nodes().values().stream()
                .filter(node -> types.contains(node.getNodeType()))
                .map(NavigationNode::getId)
                .sorted()
                .forEach(ids::add);
        return ids;
    }

    public Set<NavigationNodeType> targetsForOutcome(GuidanceOutcome outcome,
                                                     boolean assemblyPointRequired) {
        return switch (outcome) {
            case MOVE_TO_DESIGNATED_REFUGE -> Set.of(NavigationNodeType.REFUGE_AREA);
            case EVACUATE_WITH_ASSISTANCE -> assemblyPointRequired
                    ? Set.of(NavigationNodeType.ACCESSIBLE_EXIT, NavigationNodeType.REFUGE_AREA)
                    : Set.of(NavigationNodeType.ACCESSIBLE_EXIT, NavigationNodeType.EMERGENCY_EXIT,
                            NavigationNodeType.REFUGE_AREA);
            case EVACUATE_INDEPENDENTLY -> Set.of(NavigationNodeType.ACCESSIBLE_EXIT,
                    NavigationNodeType.EMERGENCY_EXIT);
            default -> Set.of();
        };
    }

    private SearchResult dijkstra(Map<Long, List<NavigationEdge>> adjacency,
                                  Long start, Set<Long> targets) {
        Map<Long, Double> distance = new HashMap<>();
        Map<Long, String> pathKeys = new HashMap<>();
        distance.put(start, 0.0);
        pathKeys.put(start, "");
        PriorityQueue<QueueEntry> queue = new PriorityQueue<>(Comparator
                .comparingDouble(QueueEntry::distance)
                .thenComparing(QueueEntry::pathKey)
                .thenComparingLong(QueueEntry::nodeId));
        queue.add(new QueueEntry(start, 0.0, "", List.of()));
        SearchResult best = null;
        while (!queue.isEmpty()) {
            QueueEntry current = queue.poll();
            if (current.distance() > distance.getOrDefault(current.nodeId(), Double.MAX_VALUE)) {
                continue;
            }
            if (targets.contains(current.nodeId())) {
                SearchResult candidate = new SearchResult(current.nodeId(), current.distance(), current.path());
                if (best == null || better(candidate, best)) {
                    best = candidate;
                }
                continue;
            }
            for (NavigationEdge edge : adjacency.getOrDefault(current.nodeId(), List.of())) {
                Long next = edge.getFromNode().getId().equals(current.nodeId())
                        ? edge.getToNode().getId() : edge.getFromNode().getId();
                double nextDistance = current.distance() + edge.getDistanceMeters();
                double known = distance.getOrDefault(next, Double.MAX_VALUE);
                List<NavigationEdge> nextPath = new ArrayList<>(current.path());
                nextPath.add(edge);
                String nextKey = pathKey(nextPath);
                if (nextDistance < known || (nextDistance == known
                        && nextKey.compareTo(pathKeys.getOrDefault(next, "")) < 0)) {
                    distance.put(next, nextDistance);
                    pathKeys.put(next, nextKey);
                    queue.add(new QueueEntry(next, nextDistance, nextKey, List.copyOf(nextPath)));
                }
            }
        }
        return best;
    }

    private boolean better(SearchResult candidate, SearchResult current) {
        if (candidate.totalDistance() != current.totalDistance()) {
            return candidate.totalDistance() < current.totalDistance();
        }
        return pathKey(candidate.edges()).compareTo(pathKey(current.edges())) < 0;
    }

    private String pathKey(List<NavigationEdge> edges) {
        StringBuilder builder = new StringBuilder();
        for (NavigationEdge edge : edges) {
            builder.append(String.format("%020d", edge.getId())).append('/');
        }
        return builder.toString();
    }

    private List<Hop> buildHops(List<NavigationEdge> edges, Map<Long, NavigationNode> nodes) {
        List<Hop> hops = new ArrayList<>();
        for (NavigationEdge edge : edges) {
            Long fromId = edge.getFromNode().getId();
            Long toId = edge.getToNode().getId();
            Long previous = hops.isEmpty() ? fromId : hops.get(hops.size() - 1).toNodeId();
            boolean forward = previous.equals(fromId);
            Long actualFrom = forward ? fromId : toId;
            Long actualTo = forward ? toId : fromId;
            NavigationNode from = nodes.get(actualFrom);
            NavigationNode to = nodes.get(actualTo);
            String instruction = "Follow " + display(edge.getConnectionType()) + " from "
                    + (from == null ? "current position" : from.getLabel()) + " to "
                    + (to == null ? "the next node" : to.getLabel())
                    + " for " + formatDistance(edge.getDistanceMeters()) + " m.";
            List<String> hopWarnings = new ArrayList<>();
            if (edge.getConnectionType() == ConnectionType.STAIRCASE) {
                hopWarnings.add("Staircase: use only if permitted by the approved procedure.");
            }
            hops.add(new Hop(actualFrom, actualTo, edge.getId(), edge.getConnectionType(),
                    edge.getDistanceMeters(), instruction,
                    edge.isWheelchairAccessible() && edge.isStepFree() && !edge.isRequiresAssistance(),
                    edge.isRequiresAssistance(), List.copyOf(hopWarnings)));
        }
        return List.copyOf(hops);
    }

    private boolean pathNodesAccessible(SearchResult search, Map<Long, NavigationNode> nodes) {
        if (!nodes.get(search.destinationId).isWheelchairAccessible()
                || !nodes.get(search.destinationId).isStepFree()) {
            return false;
        }
        for (NavigationEdge edge : search.edges) {
            for (NavigationNode node : List.of(edge.getFromNode(), edge.getToNode())) {
                NavigationNode resolved = nodes.get(node.getId());
                if (resolved != null && (!resolved.isWheelchairAccessible() || !resolved.isStepFree())) {
                    return false;
                }
            }
        }
        return true;
    }

    private List<String> warnings(List<Hop> hops, boolean accessible) {
        LinkedHashSet<String> warnings = new LinkedHashSet<>();
        warnings.add(EvacuationDecisionEngine.SUPPLEMENT_NOTICE);
        if (!accessible) {
            warnings.add("This route is not fully step-free.");
        }
        hops.stream().flatMap(hop -> hop.warnings().stream()).forEach(warnings::add);
        return List.copyOf(warnings);
    }

    private String routeHash(Long startId, SearchResult search) {
        StringBuilder builder = new StringBuilder().append(startId).append('|').append(search.destinationId);
        for (NavigationEdge edge : search.edges) {
            builder.append('|').append(edge.getId());
        }
        return HashUtil.sha256(builder.toString());
    }

    private String display(ConnectionType type) {
        return type == null ? "route" : type.name().replace('_', ' ').toLowerCase(java.util.Locale.ROOT);
    }

    private String formatDistance(double distance) {
        return String.format(java.util.Locale.ROOT, "%.1f", distance);
    }

    private record QueueEntry(Long nodeId, double distance, String pathKey, List<NavigationEdge> path) {
    }

    private record SearchResult(Long destinationId, double totalDistance, List<NavigationEdge> edges) {
    }

    public record Hop(
            Long fromNodeId,
            Long toNodeId,
            Long edgeId,
            ConnectionType connectionType,
            double distanceMeters,
            String instruction,
            boolean accessible,
            boolean requiresAssistance,
            List<String> warnings
    ) {
    }

    public record Route(
            Long startNodeId,
            Long targetNodeId,
            NavigationNodeType destinationType,
            List<Hop> hops,
            double totalDistanceMeters,
            String routeSha256,
            boolean accessible,
            boolean requiresAssistance,
            List<String> warnings
    ) {
    }

    public record Result(boolean found, Route route, String reason) {
        public static Result found(Route route) {
            return new Result(true, route, null);
        }

        public static Result none(String reason) {
            return new Result(false, null, reason);
        }
    }
}
