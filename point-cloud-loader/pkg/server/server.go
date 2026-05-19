package server

import (
	"encoding/binary"
	"encoding/json"
	"fmt"
	"net/http"
	"point-cloud-loader/pkg/loader"
	"point-cloud-loader/pkg/octree"
	"point-cloud-loader/pkg/shared"
	"strconv"
	"sync"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
)

type Server struct {
	router   *gin.Engine
	loader   *loader.PointCloudLoader
	octree   []shared.OctreeNode
	points   []shared.Point
	mu       sync.RWMutex
	filePath string
}

func NewServer(filePath string) (*Server, error) {
	s := &Server{
		filePath: filePath,
		router:   gin.Default(),
	}

	s.router.Use(cors.New(cors.Config{
		AllowAllOrigins:  true,
		AllowMethods:     []string{"GET", "POST", "OPTIONS"},
		AllowHeaders:     []string{"*"},
		ExposeHeaders:    []string{"Content-Length", "Content-Type"},
		AllowCredentials: true,
	}))

	s.setupRoutes()

	if filePath != "" {
		if err := s.loadFile(filePath); err != nil {
			return nil, err
		}
	}

	return s, nil
}

func (s *Server) setupRoutes() {
	api := s.router.Group("/api")
	{
		api.GET("/health", s.health)
		api.GET("/header", s.getHeader)
		api.GET("/points", s.getPoints)
		api.GET("/points/binary", s.getPointsBinary)
		api.GET("/octree", s.getOctree)
		api.GET("/octree/binary", s.getOctreeBinary)
		api.POST("/load", s.loadFileHandler)
		api.GET("/stats", s.getStats)
	}
}

func (s *Server) loadFile(filePath string) error {
	s.mu.Lock()
	defer s.mu.Unlock()

	if s.loader != nil {
		s.loader.Close()
	}

	ldr, err := loader.NewPointCloudLoader(filePath)
	if err != nil {
		return fmt.Errorf("failed to load file: %w", err)
	}

	points, err := ldr.ReadAllPoints()
	if err != nil {
		ldr.Close()
		return fmt.Errorf("failed to read points: %w", err)
	}

	builder := octree.NewBuilder(points)
	octreeNodes := builder.Build()

	s.loader = ldr
	s.points = builder.GetPoints()
	s.octree = octreeNodes

	return nil
}

func (s *Server) health(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{"status": "ok"})
}

func (s *Server) getHeader(c *gin.Context) {
	s.mu.RLock()
	defer s.mu.RUnlock()

	if s.loader == nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "no file loaded"})
		return
	}

	h := s.loader.GetHeader()
	c.JSON(http.StatusOK, gin.H{
		"magic":       string(h.Magic[:]),
		"version":     h.Version,
		"pointCount":  h.PointCount,
		"bounds": gin.H{
			"minX": h.MinX,
			"minY": h.MinY,
			"minZ": h.MinZ,
			"maxX": h.MaxX,
			"maxY": h.MaxY,
			"maxZ": h.MaxZ,
		},
	})
}

func (s *Server) getPoints(c *gin.Context) {
	s.mu.RLock()
	defer s.mu.RUnlock()

	if s.loader == nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "no file loaded"})
		return
	}

	offset, _ := strconv.ParseUint(c.DefaultQuery("offset", "0"), 10, 64)
	count, _ := strconv.ParseUint(c.DefaultQuery("count", "100000"), 10, 64)

	h := s.loader.GetHeader()
	if offset >= h.PointCount {
		c.JSON(http.StatusBadRequest, gin.H{"error": "offset out of range"})
		return
	}

	points, err := s.loader.ReadPoints(offset, count)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"points": points,
		"offset": offset,
		"count":  len(points),
	})
}

func (s *Server) getPointsBinary(c *gin.Context) {
	s.mu.RLock()
	defer s.mu.RUnlock()

	if s.points == nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "no file loaded"})
		return
	}

	buf := make([]byte, len(s.points)*shared.PointStride)
	for i, p := range s.points {
		idx := i * shared.PointStride
		binary.LittleEndian.PutUint32(buf[idx:idx+4], mathFloat32ToBits(p.X))
		binary.LittleEndian.PutUint32(buf[idx+4:idx+8], mathFloat32ToBits(p.Y))
		binary.LittleEndian.PutUint32(buf[idx+8:idx+12], mathFloat32ToBits(p.Z))
		buf[idx+12] = byte(p.DefectType)
		buf[idx+13] = 0
		buf[idx+14] = 0
		buf[idx+15] = 0
		binary.LittleEndian.PutUint32(buf[idx+16:idx+20], mathFloat32ToBits(p.Reflectivity))
	}

	c.Data(http.StatusOK, "application/octet-stream", buf)
}

func (s *Server) getOctree(c *gin.Context) {
	s.mu.RLock()
	defer s.mu.RUnlock()

	if s.octree == nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "no file loaded"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"nodes": s.octree,
		"count": len(s.octree),
	})
}

func (s *Server) getOctreeBinary(c *gin.Context) {
	s.mu.RLock()
	defer s.mu.RUnlock()

	if s.octree == nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "no file loaded"})
		return
	}

	buf := make([]byte, len(s.octree)*shared.OctreeNodeStride)
	for i, n := range s.octree {
		idx := i * shared.OctreeNodeStride
		binary.LittleEndian.PutUint32(buf[idx:idx+4], mathFloat32ToBits(n.MinX))
		binary.LittleEndian.PutUint32(buf[idx+4:idx+8], mathFloat32ToBits(n.MinY))
		binary.LittleEndian.PutUint32(buf[idx+8:idx+12], mathFloat32ToBits(n.MinZ))
		binary.LittleEndian.PutUint32(buf[idx+12:idx+16], mathFloat32ToBits(n.MaxX))
		binary.LittleEndian.PutUint32(buf[idx+16:idx+20], mathFloat32ToBits(n.MaxY))
		binary.LittleEndian.PutUint32(buf[idx+20:idx+24], mathFloat32ToBits(n.MaxZ))
		binary.LittleEndian.PutUint32(buf[idx+24:idx+28], n.PointStart)
		binary.LittleEndian.PutUint32(buf[idx+28:idx+32], n.PointCount)
		binary.LittleEndian.PutUint32(buf[idx+32:idx+36], n.Child0)
		binary.LittleEndian.PutUint32(buf[idx+36:idx+40], n.Child1)
		binary.LittleEndian.PutUint32(buf[idx+40:idx+44], n.Child2)
		binary.LittleEndian.PutUint32(buf[idx+44:idx+48], n.Child3)
		binary.LittleEndian.PutUint32(buf[idx+48:idx+52], n.Child4)
		binary.LittleEndian.PutUint32(buf[idx+52:idx+56], n.Child5)
		binary.LittleEndian.PutUint32(buf[idx+56:idx+60], n.Child6)
		binary.LittleEndian.PutUint32(buf[idx+60:idx+64], n.Child7)
	}

	c.Data(http.StatusOK, "application/octet-stream", buf)
}

func (s *Server) loadFileHandler(c *gin.Context) {
	var req struct {
		FilePath string `json:"filePath"`
	}
	if err := json.NewDecoder(c.Request.Body).Decode(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if err := s.loadFile(req.FilePath); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"status": "loaded"})
}

func (s *Server) getStats(c *gin.Context) {
	s.mu.RLock()
	defer s.mu.RUnlock()

	if s.points == nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "no file loaded"})
		return
	}

	defectCounts := make(map[shared.DefectType]int)
	for _, p := range s.points {
		defectCounts[p.DefectType]++
	}

	totalDefects := 0
	for t, count := range defectCounts {
		if t != shared.DefectNone {
			totalDefects += count
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"totalPoints":  len(s.points),
		"totalDefects": totalDefects,
		"defectCounts": defectCounts,
		"octreeNodes":  len(s.octree),
	})
}

func (s *Server) Run(addr string) error {
	return s.router.Run(addr)
}

func mathFloat32ToBits(f float32) uint32 {
	bits := make([]byte, 4)
	binary.LittleEndian.PutUint32(bits, float32ToBits(f))
	return binary.LittleEndian.Uint32(bits)
}
