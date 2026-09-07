package com.kitchen.backend.repository;

import com.kitchen.backend.entity.Tokens;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface TokensRepository extends JpaRepository<Tokens, Long> {
    Optional<Tokens> findByAccessToken(String accessToken);
}
