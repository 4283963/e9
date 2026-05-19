package loader

import (
	"encoding/binary"
	"fmt"
	"io"
	"os"
	"point-cloud-loader/pkg/shared"
)

type PointCloudLoader struct {
	filePath string
	header   shared.PointCloudHeader
	file     *os.File
}

func NewPointCloudLoader(filePath string) (*PointCloudLoader, error) {
	file, err := os.Open(filePath)
	if err != nil {
		return nil, fmt.Errorf("failed to open file: %w", err)
	}

	loader := &PointCloudLoader{
		filePath: filePath,
		file:     file,
	}

	if err := loader.readHeader(); err != nil {
		file.Close()
		return nil, err
	}

	return loader, nil
}

func (l *PointCloudLoader) readHeader() error {
	headerBytes := make([]byte, shared.HeaderSize)
	if _, err := l.file.ReadAt(headerBytes, 0); err != nil {
		return fmt.Errorf("failed to read header: %w", err)
	}

	copy(l.header.Magic[:], headerBytes[0:4])
	l.header.Version = binary.LittleEndian.Uint32(headerBytes[4:8])
	l.header.PointCount = binary.LittleEndian.Uint64(headerBytes[8:16])
	l.header.MinX = mathFloat32FromBytes(headerBytes[16:20])
	l.header.MinY = mathFloat32FromBytes(headerBytes[20:24])
	l.header.MinZ = mathFloat32FromBytes(headerBytes[24:28])
	l.header.MaxX = mathFloat32FromBytes(headerBytes[28:32])
	l.header.MaxY = mathFloat32FromBytes(headerBytes[32:36])
	l.header.MaxZ = mathFloat32FromBytes(headerBytes[36:40])

	if string(l.header.Magic[:]) != "PCD0" {
		return fmt.Errorf("invalid magic number: expected PCD0, got %s", string(l.header.Magic[:]))
	}

	return nil
}

func (l *PointCloudLoader) GetHeader() shared.PointCloudHeader {
	return l.header
}

func (l *PointCloudLoader) ReadPoints(offset, count uint64) ([]shared.Point, error) {
	if offset >= l.header.PointCount {
		return nil, fmt.Errorf("offset %d exceeds point count %d", offset, l.header.PointCount)
	}

	actualCount := count
	if offset+count > l.header.PointCount {
		actualCount = l.header.PointCount - offset
	}

	fileOffset := int64(shared.HeaderSize) + int64(offset)*int64(shared.PointStride)
	bufferSize := int(actualCount) * shared.PointStride
	buffer := make([]byte, bufferSize)

	if _, err := l.file.ReadAt(buffer, fileOffset); err != nil && err != io.EOF {
		return nil, fmt.Errorf("failed to read points: %w", err)
	}

	points := make([]shared.Point, actualCount)
	for i := uint64(0); i < actualCount; i++ {
		idx := int(i) * shared.PointStride
		points[i] = shared.Point{
			X:            mathFloat32FromBytes(buffer[idx : idx+4]),
			Y:            mathFloat32FromBytes(buffer[idx+4 : idx+8]),
			Z:            mathFloat32FromBytes(buffer[idx+8 : idx+12]),
			DefectType:   shared.DefectType(buffer[idx+12]),
			Reflectivity: mathFloat32FromBytes(buffer[idx+16 : idx+20]),
		}
	}

	return points, nil
}

func (l *PointCloudLoader) ReadAllPoints() ([]shared.Point, error) {
	return l.ReadPoints(0, l.header.PointCount)
}

func (l *PointCloudLoader) StreamPoints(ch chan<- shared.Point, batchSize uint64) error {
	defer close(ch)

	for offset := uint64(0); offset < l.header.PointCount; offset += batchSize {
		points, err := l.ReadPoints(offset, batchSize)
		if err != nil {
			return err
		}
		for _, p := range points {
			ch <- p
		}
	}

	return nil
}

func (l *PointCloudLoader) Close() error {
	return l.file.Close()
}

func mathFloat32FromBytes(b []byte) float32 {
	bits := binary.LittleEndian.Uint32(b)
	return float32FromBits(bits)
}
