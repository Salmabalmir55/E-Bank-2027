package net.balmir.customerservice.controllers;


import net.balmir.customerservice.entities.Customer;
import net.balmir.customerservice.service.CustomerService;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
public class CustomerRestController {
    private final CustomerService customerService;

    //injection via constr
    public CustomerRestController(CustomerService customerService) {
        this.customerService = customerService;
    }

    @GetMapping("/customers")
    public List<Customer> getAllCustomers() {

        return customerService.getAllCustomers();
    }
    /** Fiche du client connecte: son identifiant vient du jeton Keycloak (revendication customer_id). */
    @GetMapping("/customers/me")
    public Customer me(@AuthenticationPrincipal Jwt jwt) {
        Object claim = jwt.getClaim("customer_id");
        if (!(claim instanceof Number customerId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Compte non relie a un client de la banque");
        }
        return customerService.findById(customerId.longValue());
    }

    @GetMapping("/customers/{id}")
    public Customer findById(@PathVariable Long id) {
        return customerService.findById(id);
    }

    @PostMapping("/customers")
    public Customer saveCustomer(@RequestBody Customer customer) {
        return customerService.saveCustomer(customer);
    }

}