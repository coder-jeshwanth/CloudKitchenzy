package com.kitchen.backend.entity;

public enum UnitType {
    Kg,
    Gm,
    Litre,
    ML,
    Piece;

    public static UnitType fromString(String typeStr) {
        if (typeStr == null || typeStr.trim().isEmpty()) {
            return UnitType.Kg;
        }
        String sanitized = typeStr.trim();
        for (UnitType type : UnitType.values()) {
            if (type.name().equalsIgnoreCase(sanitized)) {
                return type;
            }
        }
        if ("piece".equalsIgnoreCase(sanitized) || "peice".equalsIgnoreCase(sanitized) || "pc".equalsIgnoreCase(sanitized) || "pcs".equalsIgnoreCase(sanitized)) {
            return UnitType.Piece;
        }
        if ("ml".equalsIgnoreCase(sanitized) || "millilitre".equalsIgnoreCase(sanitized)) {
            return UnitType.ML;
        }
        if ("l".equalsIgnoreCase(sanitized) || "liter".equalsIgnoreCase(sanitized) || "litre".equalsIgnoreCase(sanitized) || "litres".equalsIgnoreCase(sanitized)) {
            return UnitType.Litre;
        }
        if ("g".equalsIgnoreCase(sanitized) || "gm".equalsIgnoreCase(sanitized) || "grams".equalsIgnoreCase(sanitized) || "gram".equalsIgnoreCase(sanitized) || "kg".equalsIgnoreCase(sanitized)) {
            if ("kg".equalsIgnoreCase(sanitized)) return UnitType.Kg;
            return UnitType.Gm;
        }
        return UnitType.Kg;
    }
}
