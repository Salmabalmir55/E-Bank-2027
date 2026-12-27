package net.balmir.ebankservice.controllers;


import net.balmir.ebankservice.entities.BankAccount;
import net.balmir.ebankservice.services.EbankService;
import org.springframework.data.repository.query.Param;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
public class EbankRestController {
    private EbankService ebankService ;

    public EbankRestController(EbankService ebanService){
        this.ebankService = ebanService ;
    }

    @GetMapping("/accounts")
    public List<BankAccount> getAllBankAccounts(){
        return ebankService.getAllBankAccounts();
    }

    /** Comptes du client connecte: son identifiant de client vient du jeton Keycloak (revendication customer_id). */
    @GetMapping("/accounts/mine")
    public List<BankAccount> myAccounts(@AuthenticationPrincipal Jwt jwt) {
        Object claim = jwt.getClaim("customer_id");
        if (!(claim instanceof Number customerId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Compte non relie a un client de la banque");
        }
        return ebankService.getAccountsOfCustomer(customerId.longValue());
    }

    @GetMapping("/accounts/{id}")
    public BankAccount getBankAccountById(@PathVariable String id) {
        return ebankService.getBankAccountById(id);
    }

    @PostMapping("/accounts")
    public BankAccount save(@RequestBody BankAccount bankAccount){
         return ebankService.save(bankAccount);
    }
}
