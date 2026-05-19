package generator

import (
	"math"
	"math/rand"
	"point-cloud-loader/pkg/shared"
)

type WaferGenerator struct {
	waferRadius float32
	centerX     float32
	centerY     float32
	rng         *rand.Rand
}

func NewWaferGenerator(seed int64) *WaferGenerator {
	return &WaferGenerator{
		waferRadius: 150.0,
		centerX:     0.0,
		centerY:     0.0,
		rng:         rand.New(rand.NewSource(seed)),
	}
}

func (g *WaferGenerator) Generate(pointCount int, defectDensity float64) []shared.Point {
	points := make([]shared.Point, pointCount)
	gridSize := int(math.Sqrt(float64(pointCount)))
	step := (g.waferRadius * 2.2) / float32(gridSize)

	pointIdx := 0
	for i := 0; i < gridSize && pointIdx < pointCount; i++ {
		for j := 0; j < gridSize && pointIdx < pointCount; j++ {
			x := -g.waferRadius*1.1 + float32(i)*step
			y := -g.waferRadius*1.1 + float32(j)*step

			dx := x - g.centerX
			dy := y - g.centerY
			dist := float32(math.Sqrt(float64(dx*dx + dy*dy)))

			if dist <= g.waferRadius {
				z := g.generateSurfaceHeight(x, y, dist)

				defectType := shared.DefectNone
				reflectivity := float32(0.85 + g.rng.NormFloat64()*0.05)

				if g.rng.Float64() < defectDensity {
					defectType = shared.DefectType(g.rng.Intn(8) + 1)
					z += float32(g.rng.NormFloat64() * 0.5)

					switch defectType {
					case shared.DefectParticle:
						reflectivity = 0.3
					case shared.DefectScratch:
						reflectivity = 0.2
					case shared.DefectResidue:
						reflectivity = 0.4
					default:
						reflectivity = 0.5
					}
				}

				points[pointIdx] = shared.Point{
					X:            x,
					Y:            y,
					Z:            z,
					DefectType:   defectType,
					Reflectivity: reflectivity,
				}
				pointIdx++
			}
		}
	}

	return points[:pointIdx]
}

func (g *WaferGenerator) generateSurfaceHeight(x, y, dist float32) float32 {
	waferCurve := (dist * dist) * 0.0002
	noise := float32(g.rng.NormFloat64()) * 0.02

	gridX := float32(math.Floor(float64(x/5.0))) * 5.0
	gridY := float32(math.Floor(float64(y/5.0))) * 5.0
	featureHeight := float32(math.Sin(float64(gridX)*0.3) * math.Cos(float64(gridY)*0.3) * 0.5)

	return waferCurve + noise + featureHeight
}

func GenerateHeader(points []shared.Point) shared.PointCloudHeader {
	header := shared.PointCloudHeader{
		Magic:      [4]byte{'P', 'C', 'D', '0'},
		Version:    1,
		PointCount: uint64(len(points)),
		MinX:       points[0].X,
		MinY:       points[0].Y,
		MinZ:       points[0].Z,
		MaxX:       points[0].X,
		MaxY:       points[0].Y,
		MaxZ:       points[0].Z,
	}

	for _, p := range points {
		if p.X < header.MinX {
			header.MinX = p.X
		}
		if p.Y < header.MinY {
			header.MinY = p.Y
		}
		if p.Z < header.MinZ {
			header.MinZ = p.Z
		}
		if p.X > header.MaxX {
			header.MaxX = p.X
		}
		if p.Y > header.MaxY {
			header.MaxY = p.Y
		}
		if p.Z > header.MaxZ {
			header.MaxZ = p.Z
		}
	}

	return header
}
