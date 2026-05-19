package shared

type DefectType uint8

const (
	DefectNone            DefectType = 0
	DefectParticle        DefectType = 1
	DefectScratch         DefectType = 2
	DefectResidue         DefectType = 3
	DefectBridge          DefectType = 4
	DefectOpen            DefectType = 5
	DefectShort           DefectType = 6
	DefectMissingFeature  DefectType = 7
	DefectExcessCopper    DefectType = 8
)

type Point struct {
	X            float32
	Y            float32
	Z            float32
	DefectType   DefectType
	_            [3]uint8
	Reflectivity float32
}

type PointCloudHeader struct {
	Magic      [4]byte
	Version    uint32
	PointCount uint64
	MinX       float32
	MinY       float32
	MinZ       float32
	MaxX       float32
	MaxY       float32
	MaxZ       float32
}

type Bounds struct {
	MinX, MinY, MinZ float32
	MaxX, MaxY, MaxZ float32
}

type OctreeNode struct {
	MinX, MinY, MinZ float32
	MaxX, MaxY, MaxZ float32
	PointStart       uint32
	PointCount       uint32
	Child0           uint32
	Child1           uint32
	Child2           uint32
	Child3           uint32
	Child4           uint32
	Child5           uint32
	Child6           uint32
	Child7           uint32
}

const (
	PointStride     = 20
	HeaderSize      = 4 + 4 + 8 + 4*6
	OctreeNodeStride = 4*6 + 4 + 4 + 4*8
)
