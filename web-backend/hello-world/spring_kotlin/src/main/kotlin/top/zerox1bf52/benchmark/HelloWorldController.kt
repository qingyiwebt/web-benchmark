package top.zerox1bf52.benchmark

import org.springframework.ui.Model
import org.springframework.ui.set
import org.springframework.web.bind.annotation.RestController
import org.springframework.web.bind.annotation.GetMapping

@RestController
class HelloWorldController {
    @GetMapping("/")
    fun index(): String {
        return "Hello, World"
    }
}
