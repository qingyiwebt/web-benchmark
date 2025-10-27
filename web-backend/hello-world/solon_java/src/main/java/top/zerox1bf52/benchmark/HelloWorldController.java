package top.zerox1bf52.benchmark;

import org.noear.solon.annotation.Controller;
import org.noear.solon.annotation.Mapping;

@Controller
public class HelloWorldController {
    @Mapping("/")
    public String index() {
        return "Hello, World";
    }
}