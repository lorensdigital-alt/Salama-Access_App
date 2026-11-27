package com.safepath.backend.dto.response;

import com.safepath.backend.entity.BaseEntity;

final class Refs {

    private Refs() {
    }

    static Long id(BaseEntity entity) {
        return entity == null ? null : entity.getId();
    }
}
