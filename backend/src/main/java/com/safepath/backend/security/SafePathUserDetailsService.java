package com.safepath.backend.security;

import com.safepath.backend.repository.UserRepository;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

@Service
public class SafePathUserDetailsService implements UserDetailsService {

    private final UserRepository userRepository;

    public SafePathUserDetailsService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Override
    public UserDetails loadUserByUsername(String username) {
        return userRepository.findByEmailIgnoreCase(username)
                .map(SafePathUserDetails::new)
                .orElseThrow(() -> new UsernameNotFoundException("User not found"));
    }
}
