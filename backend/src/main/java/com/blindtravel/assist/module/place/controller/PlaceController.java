package com.blindtravel.assist.module.place.controller;

import com.blindtravel.assist.common.Result;
import com.blindtravel.assist.module.place.entity.Place;
import com.blindtravel.assist.module.place.service.PlaceService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * 场所接口
 */
@RestController
@RequestMapping("/api/v1/places")
@RequiredArgsConstructor
public class PlaceController {

    private final PlaceService placeService;

    @GetMapping
    public Result<List<Place>> list(@RequestParam(required = false) String category) {
        return Result.ok(placeService.listByCategory(category));
    }

    @GetMapping("/nearby")
    public Result<List<Place>> nearby(@RequestParam double lng,
                                       @RequestParam double lat,
                                       @RequestParam(defaultValue = "10") int limit) {
        return Result.ok(placeService.findNearby(lng, lat, limit));
    }

    @GetMapping("/{id}")
    public Result<Place> detail(@PathVariable Long id) {
        return Result.ok(placeService.getById(id));
    }
}
