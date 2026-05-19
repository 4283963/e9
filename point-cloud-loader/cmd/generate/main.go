package main

import (
	"flag"
	"log"
	"point-cloud-loader/pkg/generator"
	"point-cloud-loader/pkg/writer"
)

func main() {
	output := flag.String("output", "wafer.pcd", "output file path")
	points := flag.Int("points", 2000000, "number of points to generate")
	defectRate := flag.Float64("defects", 0.02, "defect density (0.0-1.0)")
	seed := flag.Int64("seed", 42, "random seed")
	flag.Parse()

	log.Printf("Generating %d points with %.2f%% defect density...", *points, *defectRate*100)

	gen := generator.NewWaferGenerator(*seed)
	pointData := gen.Generate(*points, *defectRate)
	header := generator.GenerateHeader(pointData)

	log.Printf("Generated %d points", len(pointData))
	log.Printf("Bounds: [%.2f, %.2f, %.2f] - [%.2f, %.2f, %.2f]",
		header.MinX, header.MinY, header.MinZ,
		header.MaxX, header.MaxY, header.MaxZ)

	w, err := writer.NewPointCloudWriter(*output)
	if err != nil {
		log.Fatalf("Failed to create writer: %v", err)
	}
	defer w.Close()

	if err := w.Write(header, pointData); err != nil {
		log.Fatalf("Failed to write file: %v", err)
	}

	log.Printf("File written to %s", *output)
}
