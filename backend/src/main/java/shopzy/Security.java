package shopzy;

import java.util.List;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import com.nimbusds.jose.jwk.source.ImmutableSecret;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.*;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.security.web.SecurityFilterChain;
import static org.springframework.http.HttpMethod.*;

@Configuration
class Security {
    @Bean BCryptPasswordEncoder passwords() { return new BCryptPasswordEncoder(12); }

    @Bean SecretKeySpec key(@Value("${shopzy.secret}") String secret) {
        byte[] bytes = secret.getBytes(StandardCharsets.UTF_8);
        if (bytes.length < 32) throw new IllegalStateException("JWT_SECRET requires 32 bytes");
        return new SecretKeySpec(bytes, "HmacSHA256");
    }

    @Bean JwtEncoder encoder(SecretKeySpec key) {
        return new NimbusJwtEncoder(new ImmutableSecret<>(key));
    }

    @Bean JwtDecoder decoder(SecretKeySpec key) {
        return NimbusJwtDecoder.withSecretKey(key).macAlgorithm(MacAlgorithm.HS256).build();
    }

    @Bean
    UrlBasedCorsConfigurationSource corsConfigurationSource(
            @Value("${shopzy.allowed-origins:http://localhost:5173,http://127.0.0.1:5173}") String origins) {
        var cors = new CorsConfiguration();
        for (String origin : origins.split(",")) {
            if (origin.contains("*") || origin.isBlank()) throw new IllegalStateException("Use exact frontend origins");
            cors.addAllowedOrigin(origin.trim());
        }
        cors.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE", "OPTIONS"));
        cors.setAllowedHeaders(List.of("Authorization", "Content-Type"));
        cors.setAllowCredentials(false);
        cors.setMaxAge(1800L);
        var source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/api/**",cors);
        return source;
    }

    @Bean SecurityFilterChain chain(HttpSecurity http, UrlBasedCorsConfigurationSource corsConfigurationSource) throws Exception {
        return http.csrf(c -> c.disable())
            .cors(c -> c.configurationSource(corsConfigurationSource))
            .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(a -> a.requestMatchers(GET,"/api/health","/api/products","/api/discover","/api/delivery").permitAll()
                .requestMatchers(POST,"/api/login","/api/register").permitAll()
                .anyRequest().authenticated())
            .oauth2ResourceServer(r -> r.jwt(j -> {})).build();
    }
}
