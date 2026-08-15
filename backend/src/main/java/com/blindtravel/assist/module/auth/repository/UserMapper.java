package com.blindtravel.assist.module.auth.repository;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.blindtravel.assist.module.auth.entity.User;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

/**
 * 用户 Mapper
 */
@Mapper
public interface UserMapper extends BaseMapper<User> {

    @Select("SELECT * FROM users WHERE (username = #{account} OR phone = #{account}) AND deleted = FALSE")
    User findByAccount(@Param("account") String account);

    @Select("SELECT * FROM users WHERE phone = #{phone} AND deleted = FALSE")
    User findByPhone(@Param("phone") String phone);
}
