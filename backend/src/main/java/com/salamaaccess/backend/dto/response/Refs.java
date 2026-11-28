package com.salamaaccess.backend.dto.response;

import com.salamaaccess.backend.entity.BaseEntity;

final class Refs {

    private Refs() {
    }

    static Long id(BaseEntity entity) {
        return entity == null ? null : entity.getId();
    }
}
