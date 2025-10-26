using Microsoft.AspNetCore.Mvc;

namespace aspnetcore.Controllers;

[ApiController]
[Route("/")]
public class HelloWorldController : ControllerBase
{
    [HttpGet(Name = "/")]
    public IActionResult Get()
    {
        return Ok("Hello, World");
    }
}
