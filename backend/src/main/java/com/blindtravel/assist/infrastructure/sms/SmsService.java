package com.blindtravel.assist.infrastructure.sms;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/**
 * 短信服务（MVP阶段打印日志，后续接入阿里云短信）
 */
@Slf4j
@Service
public class SmsService {

    @Value("${sms.aliyun.sign-name:盲人出行协助}")
    private String signName;

    /**
     * 发送短信（当前为 mock）
     */
    public void send(String phone, String templateCode, String content) {
        log.info("[SMS模拟] 发送短信到 {} | 签名: {} | 模板: {} | 内容: {}", phone, signName, templateCode, content);
    }

    /**
     * 发送出行通知给场所工作人员
     */
    public void notifyStaff(String phone, String passengerName, String arrivalTime, String location) {
        String content = String.format("【%s】%s将于%s到达%s，请做好接应准备。", signName, passengerName, arrivalTime, location);
        send(phone, "STAFF_NOTICE", content);
    }

    /**
     * 发送SOS告警
     */
    public void sendSosAlert(String phone, String userName, String location) {
        String content = String.format("【%s】紧急！%s在%s发出SOS求救信号，请立即处理！", signName, userName, location);
        send(phone, "SOS_ALERT", content);
    }
}
