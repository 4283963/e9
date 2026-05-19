package octree

import (
	"point-cloud-loader/pkg/shared"
	"sort"
)

const (
	MaxPointsPerNode = 4096
	MaxDepth         = 12
)

type Builder struct {
	points      []shared.Point
	nodes       []shared.OctreeNode
	nodeCounter uint32
}

func NewBuilder(points []shared.Point) *Builder {
	return &Builder{
		points: points,
		nodes:  make([]shared.OctreeNode, 0, 1024),
	}
}

func (b *Builder) Build() []shared.OctreeNode {
	if len(b.points) == 0 {
		return nil
	}

	bounds := b.calculateBounds(0, len(b.points))

	b.nodes = append(b.nodes, shared.OctreeNode{
		MinX: bounds.MinX,
		MinY: bounds.MinY,
		MinZ: bounds.MinZ,
		MaxX: bounds.MaxX,
		MaxY: bounds.MaxY,
		MaxZ: bounds.MaxZ,
	})

	b.buildRecursive(0, 0, len(b.points), 0)

	return b.nodes
}

func (b *Builder) buildRecursive(nodeIdx uint32, start, count int, depth int) {
	node := &b.nodes[nodeIdx]
	node.PointStart = uint32(start)
	node.PointCount = uint32(count)

	if count <= MaxPointsPerNode || depth >= MaxDepth {
		return
	}

	midX := (node.MinX + node.MaxX) / 2
	midY := (node.MinY + node.MaxY) / 2
	midZ := (node.MinZ + node.MaxZ) / 2

	partitions := make([][]int, 8)
	for i := 0; i < 8; i++ {
		partitions[i] = make([]int, 0, count/8)
	}

	for i := start; i < start+count; i++ {
		p := b.points[i]
		octant := 0
		if p.X > midX {
			octant |= 1
		}
		if p.Y > midY {
			octant |= 2
		}
		if p.Z > midZ {
			octant |= 4
		}
		partitions[octant] = append(partitions[octant], i)
	}

	currentPos := start
	for i := 0; i < 8; i++ {
		if len(partitions[i]) == 0 {
			b.setChild(node, i, 0xFFFFFFFF)
			continue
		}

		sort.Slice(partitions[i], func(a, bIdx int) bool {
			return partitions[i][a] < partitions[i][bIdx]
		})

		for _, idx := range partitions[i] {
			b.points[currentPos], b.points[idx] = b.points[idx], b.points[currentPos]
			currentPos++
		}

		childStart := currentPos - len(partitions[i])
		childCount := len(partitions[i])

		childIdx := uint32(len(b.nodes))
		b.nodes = append(b.nodes, shared.OctreeNode{
			MinX: node.MinX,
			MinY: node.MinY,
			MinZ: node.MinZ,
			MaxX: node.MaxX,
			MaxY: node.MaxY,
			MaxZ: node.MaxZ,
		})

		if i&1 != 0 {
			b.nodes[childIdx].MinX = midX
		} else {
			b.nodes[childIdx].MaxX = midX
		}
		if i&2 != 0 {
			b.nodes[childIdx].MinY = midY
		} else {
			b.nodes[childIdx].MaxY = midY
		}
		if i&4 != 0 {
			b.nodes[childIdx].MinZ = midZ
		} else {
			b.nodes[childIdx].MaxZ = midZ
		}

		b.setChild(node, i, childIdx)
		b.buildRecursive(childIdx, childStart, childCount, depth+1)
	}
}

func (b *Builder) setChild(node *shared.OctreeNode, childIdx int, value uint32) {
	switch childIdx {
	case 0:
		node.Child0 = value
	case 1:
		node.Child1 = value
	case 2:
		node.Child2 = value
	case 3:
		node.Child3 = value
	case 4:
		node.Child4 = value
	case 5:
		node.Child5 = value
	case 6:
		node.Child6 = value
	case 7:
		node.Child7 = value
	}
}

func (b *Builder) calculateBounds(start, count int) shared.Bounds {
	if count == 0 {
		return shared.Bounds{}
	}

	minX, minY, minZ := b.points[start].X, b.points[start].Y, b.points[start].Z
	maxX, maxY, maxZ := minX, minY, minZ

	for i := start + 1; i < start+count; i++ {
		p := b.points[i]
		if p.X < minX {
			minX = p.X
		}
		if p.Y < minY {
			minY = p.Y
		}
		if p.Z < minZ {
			minZ = p.Z
		}
		if p.X > maxX {
			maxX = p.X
		}
		if p.Y > maxY {
			maxY = p.Y
		}
		if p.Z > maxZ {
			maxZ = p.Z
		}
	}

	return shared.Bounds{
		MinX: minX,
		MinY: minY,
		MinZ: minZ,
		MaxX: maxX,
		MaxY: maxY,
		MaxZ: maxZ,
	}
}

func (b *Builder) GetPoints() []shared.Point {
	return b.points
}
