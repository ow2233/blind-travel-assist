# 盲人出行协助平台后端 - 云端镜像
# 编译产物为 Java 21 字节码（pom.xml java.version=21），用 JRE 21 运行
FROM eclipse-temurin:21-jre
# ffmpeg：后端 BaiduAsrService 用它把任意采样率音频统一转成 16kHz 单声道 m4a 再送百度
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY assist-0.1.0.jar app.jar
ENV JAVA_OPTS="-Xmx256m -Xms128m -Duser.timezone=Asia/Shanghai"
EXPOSE 8080
ENTRYPOINT ["sh", "-c", "java $JAVA_OPTS -jar app.jar"]
