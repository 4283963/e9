package writer

import "math"

func mathFloat32ToBits(f float32) uint32 {
	return math.Float32bits(f)
}
