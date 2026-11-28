package com.salamaaccess.backend.security;

import com.salamaaccess.backend.repository.UserRepository;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

@Service
public class SalamaAccessUserDetailsService implements UserDetailsService {

    private final UserRepository userRepository;

    public SalamaAccessUserDetailsService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Override
    public UserDetails loadUserByUsername(String username) {
        return userRepository.findByEmailIgnoreCase(username)
                .map(SalamaAccessUserDetails::new)
                .orElseThrow(() -> new UsernameNotFoundException("User not found"));
    }
}
