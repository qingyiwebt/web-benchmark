package main

import (
	"fmt"
	"log"
	"net/http"
)

func handler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "text/plain")
	fmt.Fprintf(w, "Hello, World")
}

func main() {
	http.HandleFunc("/", handler)
	if err := http.ListenAndServe(":32000", nil); err != nil {
		log.Fatal("ListenAndServe: ", err)
	}
}
