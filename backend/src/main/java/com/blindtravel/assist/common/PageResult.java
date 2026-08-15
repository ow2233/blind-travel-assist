package com.blindtravel.assist.common;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

/**
 * 分页响应
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class PageResult<T> {

    private long total;
    private long page;
    private long size;
    private List<T> rows;

    public static <T> PageResult<T> of(long total, long page, long size, List<T> rows) {
        return new PageResult<>(total, page, size, rows);
    }
}
