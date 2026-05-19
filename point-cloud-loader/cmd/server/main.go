package main

import (
	"flag"
	"log"
	"point-cloud-loader/pkg/server"
)

func main() {
	addr := flag.String("addr", ":8080", "server address")
	file := flag.String("file", "", "point cloud file path")
	flag.Parse()

	srv, err := server.NewServer(*file)
	if err != nil {
		log.Fatalf("Failed to create server: %v", err)
	}

	log.Printf("Server starting on %s", *addr)
	if err := srv.Run(*addr); err != nil {
		log.Fatalf("Server failed: %v", err)
	}
}
