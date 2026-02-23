# Geofence Radius Visualization - Latitude & Longitude

## Geofence Concept Diagram

```
                    LATITUDE
                        ^
                        |
                        |
    Office Location     |     200m Radius
    (37.7749, -122.4194)|
           ●------------|------------●
           |            |            |
           |            |            |
           |            |            |
           |            |            |
           |            |            |
           |            |            |
           |            |            |
           ●------------|------------●
                        |
                        |
                        |
                        +--------------------------> LONGITUDE
```

## Mathematical Representation

### Geofence Circle Formula
```
Distance between two points:
d = √[(lat2 - lat1)² + (lon2 - lon1)²] × 111,320 meters

Where 111,320m = 1 degree of latitude
```

### Geofence Check Algorithm
```javascript
function isInGeofence(userLat, userLon, officeLat, officeLon, radius = 200) {
  // Convert to radians
  const lat1 = toRadians(officeLat);
  const lon1 = toRadians(officeLon);
  const lat2 = toRadians(userLat);
  const lon2 = toRadians(userLon);
  
  // Haversine formula
  const dLat = lat2 - lat1;
  const dLon = lon2 - lon1;
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
            Math.cos(lat1) * Math.cos(lat2) *
            Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  const distance = 6371000 * c; // Earth's radius in meters
  
  return distance <= radius;
}
```

## Real-World Example

### San Francisco Office Coordinates
```
Office: 37.7749°N, 122.4194°W
Radius: 200 meters

Geofence Boundaries:
- North: 37.7767°N
- South: 37.7731°N  
- East: 122.4172°W
- West: 122.4216°W
```

### Coordinate Grid Visualization
```
          37.7767°N (North Boundary)
              ┌─────────────┐
              │             │
              │     ●       │ ← Office (37.7749°N, 122.4194°W)
              │             │
              └─────────────┘
          37.7731°N (South Boundary)
          122.4216°W    122.4172°W
          (West)         (East)
```

## GPS Accuracy Zones

```
● User Location
○ High Accuracy (≤5m)
◐ Medium Accuracy (5-20m)  
◑ Low Accuracy (>20m)

Geofence Detection:
- High Accuracy: Immediate check-in
- Medium Accuracy: 2-3 second delay
- Low Accuracy: Manual verification required
```

## Multiple Office Locations

```
Office A: 37.7749°N, 122.4194°W ●
Office B: 37.7849°N, 122.4094°W ●
Office C: 37.7649°N, 122.4294°W ●

Each with 200m radius geofence
```

## Distance Calculation Chart

| Distance from Office | Status | Action |
|---------------------|--------|--------|
| 0-200m | Inside Geofence | Auto Check-In |
| 200-500m | Near Zone | Prepare Check-In |
| 500m-1km | Far Zone | Manual Check-In |
| >1km | Outside Zone | Remote Work Mode |

## Implementation Notes

- **200m radius** = ~0.0018 degrees latitude
- **Longitude conversion** varies by latitude
- **GPS accuracy** affects geofence reliability
- **Battery optimization** reduces update frequency
