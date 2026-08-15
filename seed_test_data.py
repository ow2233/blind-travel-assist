#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
盲人出行协助平台 - 测试数据生成脚本
覆盖全部 13 张业务表，让管理端各页面有数据展示。
用法: python seed_test_data.py
幂等：可重复运行，先清空业务表再重新插入（places / agent_prompt_templates 种子保留）。
"""
import psycopg2
from datetime import datetime, timedelta

DB = dict(host='localhost', port=5432, dbname='blindtravel', user='blindtravel', password='blindtravel123')
# 所有测试用户统一密码 admin123（BCrypt 哈希取自 V1 种子）
PW = '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy'
NOW = datetime.now()


def seed(cur):
    # ============================================================
    # 1. 清理（保持幂等，保留种子用户/场所/Agent模板）
    # ============================================================
    for t in ['family_bindings', 'handover_records', 'location_tracks', 'sos_alerts', 'trip_segments',
              'trips', 'complaints', 'agent_call_logs', 'notifications']:
        cur.execute(f"DELETE FROM {t}")
    cur.execute("DELETE FROM volunteer_places WHERE volunteer_id > 3")
    cur.execute("DELETE FROM volunteer_profiles WHERE user_id > 3")
    cur.execute("DELETE FROM users WHERE id > 3")
    print("  已清理业务表")

    def get_user_id(username):
        cur.execute("SELECT id FROM users WHERE username=%s", (username,))
        return cur.fetchone()[0]

    def get_place_id(name):
        cur.execute("SELECT id FROM places WHERE name=%s", (name,))
        return cur.fetchone()[0]

    def get_template_id(agent_type):
        cur.execute("SELECT id FROM agent_prompt_templates WHERE agent_type=%s AND status='ACTIVE'", (agent_type,))
        return cur.fetchone()[0]

    # ============================================================
    # 2. 用户（补充盲人/志愿者/亲友）
    # ============================================================
    new_users = [
        ('wangfang', '王芳', '13900000001', 'BLIND', 'STICK', 1),
        ('liuqiang', '刘强', '13900000002', 'BLIND', 'GUIDE_DOG', 1),
        ('zhaoli', '赵丽', '13900000003', 'VOLUNTEER', None, 1),
        ('sunmei', '孙梅', '13900000004', 'VOLUNTEER', None, 1),
        ('zhoujie', '周杰', '13900000005', 'VOLUNTEER', None, 1),
        ('chenjing', '陈静', '13900000006', 'FAMILY', None, 1),
        ('mengyue', '孟悦', '13900000007', 'BLIND', 'WHEELCHAIR', 0),  # 冻结用户
    ]
    for username, real, phone, role, dis, status in new_users:
        cur.execute(
            "INSERT INTO users (username,password,phone,real_name,role,disability_type,verified,status) "
            "VALUES (%s,%s,%s,%s,%s,%s,TRUE,%s)",
            (username, PW, phone, real, role, dis, status))

    uid = {u: get_user_id(u) for u in ['blind_test', 'volunteer_test', 'wangfang', 'liuqiang',
                                       'zhaoli', 'sunmei', 'zhoujie', 'chenjing']}
    pid = {p: get_place_id(p) for p in
           ['北京协和医院', '北京同仁医院', '中国工商银行(东城支行)', '天坛公园', '永辉超市(东城店)', '北京站']}
    # 亲友绑定（亲友端可见性依赖 family_bindings，seed 原先不写导致亲友端为空）
    cur.execute("INSERT INTO family_bindings (family_user_id, blind_user_id, relation, status) VALUES (%s,%s,%s,%s)",
                (uid['chenjing'], uid['wangfang'], '女儿', 'ACTIVE'))
    cur.execute("INSERT INTO family_bindings (family_user_id, blind_user_id, relation, status) VALUES (%s,%s,%s,%s)",
                (uid['chenjing'], uid['blind_test'], '家人', 'ACTIVE'))
    cur.execute("INSERT INTO family_bindings (family_user_id, blind_user_id, relation, status) VALUES (%s,%s,%s,%s)",
                (uid['chenjing'], uid['liuqiang'], '家人', 'ACTIVE'))
    print("  用户/场所 ID 就绪")

    # ============================================================
    # 3. 志愿者资料（2 个 APPROVED 新志愿者 + 1 个 PENDING 待审核）
    # ============================================================
    vol_profiles = [
        (uid['zhaoli'], 'GREEN', '协和医院导医', 'APPROVED'),
        (uid['sunmei'], 'YELLOW', '东华门社区服务中心', 'APPROVED'),
        (uid['zhoujie'], 'RED', None, 'PENDING'),
    ]
    for user_id, level, workplace, audit in vol_profiles:
        cur.execute(
            "INSERT INTO volunteer_profiles (user_id,volunteer_level,workplace,credit_score,total_trips,completed_trips,avg_rating,audit_status) "
            "VALUES (%s,%s,%s,90,5,4,4.8,%s)",
            (user_id, level, workplace, audit))
    # 志愿者绑定场所（赵丽绑协和+同仁，孙梅绑社区+超市）
    cur.execute("INSERT INTO volunteer_places (volunteer_id,place_id) VALUES (%s,%s),(%s,%s)",
                (uid['zhaoli'], pid['北京协和医院'], uid['zhaoli'], pid['北京同仁医院']))
    cur.execute("INSERT INTO volunteer_places (volunteer_id,place_id) VALUES (%s,%s)",
                (uid['sunmei'], get_place_id('东华门社区服务中心')))
    print("  志愿者资料就绪")

    # ============================================================
    # 4. 出行任务（覆盖全部 6 种状态）
    # ============================================================
    trips = [
        # (blind, volunteer, family, place, purpose, transport, status, sos, scheduled, start, end)
        (uid['blind_test'], uid['volunteer_test'], uid['chenjing'], pid['北京协和医院'],
         'ERRAND', 'TAXI', 'COMPLETED', False, NOW - timedelta(days=1, hours=3), NOW - timedelta(days=1, hours=2), NOW - timedelta(days=1, hours=1)),
        (uid['wangfang'], uid['sunmei'], None, pid['天坛公园'],
         'LEISURE', 'WALK', 'COMPLETED', False, NOW - timedelta(days=2, hours=5), NOW - timedelta(days=2, hours=4), NOW - timedelta(days=2, hours=3)),
        (uid['blind_test'], None, uid['chenjing'], pid['永辉超市(东城店)'],
         'ERRAND', 'BUS', 'CANCELLED', False, NOW - timedelta(days=1, hours=6), None, None),
        (uid['blind_test'], uid['volunteer_test'], None, pid['北京同仁医院'],
         'ERRAND', 'SUBWAY', 'MATCHED', False, NOW + timedelta(hours=2), None, None),
        (uid['wangfang'], None, None, pid['北京协和医院'],
         'ERRAND', 'TAXI', 'PENDING', False, NOW + timedelta(hours=4), None, None),
        (uid['liuqiang'], uid['zhaoli'], None, pid['北京站'],
         'COMMUTE', 'SUBWAY', 'IN_PROGRESS', True, NOW - timedelta(hours=1), NOW - timedelta(minutes=50), None),
    ]
    trip_ids = []
    for i, (blind, vol, fam, place, purpose, transport, status, sos, sched, start, end) in enumerate(trips, 1):
        trip_no = f"T{NOW:%Y%m%d}{i:03d}"
        cur.execute(
            "INSERT INTO trips (trip_no,blind_user_id,volunteer_id,family_user_id,origin_name,dest_name,place_id,"
            "purpose,transport_type,status,scheduled_time,start_time,end_time,sos_triggered,sos_time) "
            "VALUES (%s,%s,%s,%s,'朝阳区建外SOHO',%s,%s,%s,%s,%s,%s,%s,%s,%s,%s) RETURNING id",
            (trip_no, blind, vol, fam, '住所', place, purpose, transport, status, sched, start, end, sos,
             sched if sos else None))
        trip_ids.append(cur.fetchone()[0])

    # 段进度按状态设置
    segment_progress = {
        'PENDING': [0, 0, 0, 0], 'MATCHED': [0, 0, 0, 0], 'IN_PROGRESS': [2, 1, 0, 0],
        'COMPLETED': [2, 2, 2, 2], 'CANCELLED': [0, 0, 0, 0],
    }
    for trip, (_, _, _, _, _, _, status, *rest) in zip(trip_ids, trips):
        prog = segment_progress[status]
        cur.execute("UPDATE trips SET segment_departure=%s,segment_transit=%s,segment_arrival=%s,segment_service=%s WHERE id=%s",
                    (*prog, trip))
    print("  行程就绪")

    # ============================================================
    # 5. 四段记录明细（每条行程 4 段）
    # ============================================================
    seg_types = ['DEPARTURE', 'TRANSIT', 'ARRIVAL', 'SERVICE']
    for i, trip in enumerate(trip_ids):
        status = trips[i][6]
        for j, seg in enumerate(seg_types):
            seg_status = 'COMPLETED' if status == 'COMPLETED' else ('IN_PROGRESS' if (status == 'IN_PROGRESS' and j <= 1) else 'PENDING')
            cur.execute(
                "INSERT INTO trip_segments (trip_id,segment_type,status,helper_type) VALUES (%s,%s,%s,%s)",
                (trip, seg, seg_status, 'VOLUNTEER' if seg in ('ARRIVAL', 'SERVICE') else 'APP'))
    print("  四段记录就绪")

    # ============================================================
    # 6. GPS 轨迹（进行中行程 5 个点）
    # ============================================================
    in_prog = trip_ids[5]
    for k in range(5):
        cur.execute(
            "INSERT INTO location_tracks (trip_id,user_id,user_type,location,speed,bearing,accuracy,recorded_at) "
            "VALUES (%s,%s,'BLIND',ST_SetSRID(ST_MakePoint(%s,%s),4326),%s,%s,%s,%s)",
            (in_prog, uid['liuqiang'], 116.4125 + k * 0.002, 39.9032 + k * 0.001, 3.5, 90, 5.0,
             NOW - timedelta(minutes=50 - k * 10)))
    print("  GPS 轨迹就绪")

    # ============================================================
    # 7. SOS 告警（IN_PROGRESS 那条触发过 SOS）
    # ============================================================
    cur.execute(
        "INSERT INTO sos_alerts (trip_id,user_id,location,status,created_at) "
        "VALUES (%s,%s,ST_SetSRID(ST_MakePoint(116.414,39.904),4326),'HANDLING',%s)",
        (in_prog, uid['liuqiang'], NOW - timedelta(minutes=30)))
    print("  SOS 告警就绪")

    # ============================================================
    # 8. 通知记录
    # ============================================================
    notifs = [
        (uid['blind_test'], '出行状态更新', '您的出行任务已完成，感谢使用。', 'TRIP', trip_ids[0]),
        (uid['blind_test'], '志愿者已接单', '李华志愿者已接单，请注意出发时间。', 'TRIP', trip_ids[3]),
        (uid['volunteer_test'], '志愿者审核通过', '恭喜！您的志愿者申请已通过审核。', 'AUDIT', 2),
        (uid['zhaoli'], 'SOS 告警', '您陪同的行程触发 SOS，请立即关注。', 'SOS', in_prog),
        (uid['blind_test'], '投诉处理结果', '您的投诉已处理，结果：警告。', 'COMPLAINT', 1),
    ]
    for user_id, title, content, rtype, rid in notifs:
        cur.execute(
            "INSERT INTO notifications (user_id,type,title,content,related_id,related_type,is_read) "
            "VALUES (%s,'SYSTEM',%s,%s,%s,%s,FALSE)",
            (user_id, title, content, rid, rtype))
    print("  通知就绪")

    # ============================================================
    # 9. 交接确认记录（2 条完成行程）
    # ============================================================
    for tid in trip_ids[:2]:
        cur.execute(
            "INSERT INTO handover_records (trip_id,segment_type,from_type,to_type,confirmed_by) "
            "VALUES (%s,'ARRIVAL','STAFF','VOLUNTEER',%s)",
            (tid, uid['volunteer_test']))
        cur.execute(
            "INSERT INTO handover_records (trip_id,segment_type,from_type,to_type,confirmed_by) "
            "VALUES (%s,'SERVICE','VOLUNTEER','STAFF',%s)",
            (tid, uid['volunteer_test']))
    print("  交接记录就绪")

    # ============================================================
    # 10. Agent 调用日志（4 种类型各 1 条）
    # ============================================================
    agent_calls = [
        ('VOICE_ASSISTANT', uid['blind_test'], 'TRIP', '我要去协和医院挂号', '协和医院，东城区。打车还是地铁？', 'SUCCESS', 120, 340, 2),
        ('EXCEPTION_HANDLER', uid['volunteer_test'], 'TRIP', '志愿者临时取消接单', '{"has_anomaly":true,"type":"VOLUNTEER_CANCEL","severity":"HIGH"}', 'SUCCESS', 95, 180, 1),
        ('SECURITY_MONITOR', uid['blind_test'], 'SOS', 'GPS 轨迹偏离超过200m', '{"risk_level":"HIGH","risk_type":"ROUTE_DEVIATION"}', 'SUCCESS', 150, 260, 3),
        ('DISPATCH', uid['volunteer_test'], 'TRIP', '为协和医院行程匹配志愿者', '{"selected_volunteer_id":3,"match_score":88}', 'TIMEOUT', 200, 100, 4),
    ]
    for agent_type, user_id, rtype, input_text, output, status, tokens, latency, rid in agent_calls:
        cur.execute(
            "INSERT INTO agent_call_logs (template_id,agent_type,prompt_version,user_id,related_type,related_id,"
            "input_text,output_text,actual_tokens,latency_ms,call_status) "
            "VALUES (%s,%s,1,%s,%s,%s,%s,%s,%s,%s,%s)",
            (get_template_id(agent_type), agent_type, user_id, rtype, rid, input_text, output, tokens, latency, status))
    print("  Agent 调用日志就绪")

    # ============================================================
    # 11. 投诉（3 条不同状态）
    # ============================================================
    complaints = [
        (uid['wangfang'], 'VOLUNTEER', uid['volunteer_test'], trip_ids[0], 'ATTITUDE',
         '志愿者到达后态度冷漠，没有主动协助。', 'PENDING', None, None, None),
        (uid['blind_test'], 'TRIP', trip_ids[3], trip_ids[3], 'NO_SHOW',
         '接单志愿者未能按时到达约定地点。', 'INVESTIGATING', uid['zhaoli'], None, 'SUSPEND'),
        (uid['liuqiang'], 'OTHER', None, trip_ids[5], 'SAFETY',
         '行程中感觉路线不安全，希望平台加强保障。', 'RESOLVED', uid['zhaoli'], '已向用户致歉并处理', 'CLOSE'),
    ]
    for complainant, ttype, tid, trip_ref, category, desc, status, handler, remark, result in complaints:
        cur.execute(
            "INSERT INTO complaints (complainant_id,target_type,target_id,trip_id,category,description,status,"
            "handler_id,handle_remark,handle_result,handled_at) "
            "VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)",
            (complainant, ttype, tid, trip_ref, category, desc, status, handler, remark, result,
             NOW - timedelta(days=1) if status == 'RESOLVED' else None))
    print("  投诉就绪")


def main():
    conn = psycopg2.connect(**DB)
    conn.autocommit = False
    cur = conn.cursor()
    try:
        seed(cur)
        conn.commit()
        print("\n[OK] 测试数据已全部生成")
        cur.execute("""
            SELECT 'users' t, count(*) FROM users UNION ALL SELECT 'places', count(*) FROM places
            UNION ALL SELECT 'trips', count(*) FROM trips UNION ALL SELECT 'complaints', count(*) FROM complaints
            UNION ALL SELECT 'agent_call_logs', count(*) FROM agent_call_logs
            UNION ALL SELECT 'notifications', count(*) FROM notifications
            UNION ALL SELECT 'trip_segments', count(*) FROM trip_segments
            UNION ALL SELECT 'sos_alerts', count(*) FROM sos_alerts
            ORDER BY t
        """)
        for row in cur.fetchall():
            print(f"    {row[0]:<16} {row[1]}")
    except Exception as e:
        conn.rollback()
        print(f"[ERROR] 失败: {e}")
        raise
    finally:
        cur.close()
        conn.close()


if __name__ == '__main__':
    main()
