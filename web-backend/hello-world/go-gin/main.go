package main

import (
	"github.com/gin-gonic/gin"
)

func main() {
	r := gin.New()
	r.GET("/", func(c *gin.Context) {
		c.String(200, "Hello, World")
	})

	// Server will listen on 0.0.0.0:8080 (localhost:8080 on Windows)
	r.Run()
}
