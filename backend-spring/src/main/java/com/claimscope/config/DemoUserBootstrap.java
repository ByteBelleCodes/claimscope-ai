package com.claimscope.config;

import com.claimscope.entity.User;
import com.claimscope.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
public class DemoUserBootstrap implements CommandLineRunner {
    private static final Logger log = LoggerFactory.getLogger(DemoUserBootstrap.class);
    private static final String DEMO_PASSWORD = "DemoPass123!";
    private static final String PLACEHOLDER_HASH = "$2b$10$wP/2H4xZ6sA6i1xK7Q3jOe4N2xL8Q2M9Y5nK7zL3rP9mQ1aX8cE6i";

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public DemoUserBootstrap(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    public void run(String... args) {
        for (String email : List.of("adjuster@claimscope.ai", "user@claimscope.ai")) {
            userRepository.findByEmail(email).ifPresent(user -> {
                if (PLACEHOLDER_HASH.equals(user.getPasswordHash())) {
                    user.setPasswordHash(passwordEncoder.encode(DEMO_PASSWORD));
                    userRepository.save(user);
                    log.info("Initialized BCrypt password hash for demo account {}", email);
                }
            });
        }
    }
}
