package com.salamaaccess.backend.dto.response;

import java.util.List;

public record NavigationGraphResponse(
        FloorPlanResponse floorPlan,
        List<NavigationNodeResponse> nodes,
        List<NavigationEdgeResponse> edges,
        String graphSha256,
        boolean approvedPlan,
        String safetyNotice
) {
}
