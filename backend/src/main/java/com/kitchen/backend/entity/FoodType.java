package com.kitchen.backend.entity;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;

public enum FoodType {
    veg("veg"),
    nonVeg("non-veg"),
    egg("egg");

    private final String value;

    FoodType(String value) {
        this.value = value;
    }

    @JsonValue
    public String getValue() {
        return value;
    }

    @JsonCreator
    public static FoodType fromString(String val) {
        if (val == null || val.trim().isEmpty()) {
            return veg;
        }
        String clean = val.trim().toLowerCase().replace("-", "").replace("_", "");
        if (clean.equals("nonveg")) {
            return nonVeg;
        }
        if (clean.equals("egg")) {
            return egg;
        }
        return veg;
    }
}
