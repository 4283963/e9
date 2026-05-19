package writer

import (
	"encoding/binary"
	"fmt"
	"os"
	"point-cloud-loader/pkg/shared"
)

type PointCloudWriter struct {
	file     *os.File
	filePath string
}

func NewPointCloudWriter(filePath string) (*PointCloudWriter, error) {
	file, err := os.Create(filePath)
	if err != nil {
		return nil, fmt.Errorf("failed to create file: %w", err)
	}

	return &PointCloudWriter{
		file:     file,
		filePath: filePath,
	}, nil
}

func (w *PointCloudWriter) Write(header shared.PointCloudHeader, points []shared.Point) error {
	if err := w.writeHeader(header); err != nil {
		return err
	}

	for _, p := range points {
		if err := w.writePoint(p); err != nil {
			return err
		}
	}

	return w.file.Sync()
}

func (w *PointCloudWriter) writeHeader(header shared.PointCloudHeader) error {
	buf := make([]byte, shared.HeaderSize)

	copy(buf[0:4], header.Magic[:])
	binary.LittleEndian.PutUint32(buf[4:8], header.Version)
	binary.LittleEndian.PutUint64(buf[8:16], header.PointCount)
	binary.LittleEndian.PutUint32(buf[16:20], float32ToBits(header.MinX))
	binary.LittleEndian.PutUint32(buf[20:24], float32ToBits(header.MinY))
	binary.LittleEndian.PutUint32(buf[24:28], float32ToBits(header.MinZ))
	binary.LittleEndian.PutUint32(buf[28:32], float32ToBits(header.MaxX))
	binary.LittleEndian.PutUint32(buf[32:36], float32ToBits(header.MaxY))
	binary.LittleEndian.PutUint32(buf[36:40], float32ToBits(header.MaxZ))

	_, err := w.file.Write(buf)
	return err
}

func (w *PointCloudWriter) writePoint(p shared.Point) error {
	buf := make([]byte, shared.PointStride)

	binary.LittleEndian.PutUint32(buf[0:4], float32ToBits(p.X))
	binary.LittleEndian.PutUint32(buf[4:8], float32ToBits(p.Y))
	binary.LittleEndian.PutUint32(buf[8:12], float32ToBits(p.Z))
	buf[12] = byte(p.DefectType)
	buf[13] = 0
	buf[14] = 0
	buf[15] = 0
	binary.LittleEndian.PutUint32(buf[16:20], float32ToBits(p.Reflectivity))

	_, err := w.file.Write(buf)
	return err
}

func (w *PointCloudWriter) Close() error {
	return w.file.Close()
}

func float32ToBits(f float32) uint32 {
	bits := make([]byte, 4)
	binary.LittleEndian.PutUint32(bits, mathFloat32ToBits(f))
	return binary.LittleEndian.Uint32(bits)
}
