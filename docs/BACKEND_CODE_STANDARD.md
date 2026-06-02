# 后端代码生成规范

## 1. 适用范围

本规范来自内部后端 Codex Skill，适用于 Java / Spring Boot 后端模块开发。

当前仓库已有 Node.js 后端代码时，应优先遵循当前仓库既有结构和风格；如后续接入 Java 后端模块，再按本文执行。

## 2. 技术栈

- Spring Boot 2.6.7
- Spring Cloud 2021.0.2
- Spring Cloud Alibaba 2021.0.1.0
- Java 1.8
- MyBatis-Plus 3.5.1
- MySQL
- Redis
- Knife4j 3.0.3
- Fastjson 1.2.83
- Hutool 5.8.16

## 3. 分层结构

```text
com.crb.ai
├── controller/
├── service/db/
│   ├── XxxService.java
│   └── impl/XxxServiceImpl.java
├── dao/
├── model/
│   ├── XxxEntity.java
│   ├── dto/
│   ├── vo/
│   └── vo/rbac/
├── exception/
├── config/
├── constant/
└── utils/
```

## 4. 开发流程

后端开发按顺序进行：

1. 需求分析：明确业务场景、功能边界、数据模型、接口清单。
2. 数据库设计：字段、类型、注释、索引、迁移脚本。
3. Entity：数据库表映射实体。
4. Dao：Mapper 接口和 XML。
5. DTO：CreateDTO、UpdateDTO、QueryDTO。
6. VO：返回对象。
7. Service：业务逻辑。
8. Controller：REST 接口。
9. 自测：接口、参数、数据库、事务、异常。

## 5. 数据库迁移

DDL 文件放到：

```text
src/main/resources/db.migration/V{版本}__{描述}.sql
```

表结构应包含必要字段：

- `id`
- `create_time`
- `create_user`
- `update_time`
- `update_user`
- `is_delete`
- `version`

## 6. Entity 规范

- 使用 `@Getter`、`@Setter`、`@Accessors(chain = true)`。
- 不使用 `@Data`。
- 使用 `@TableName`。
- 主键使用 `@TableId`。
- 逻辑删除使用 `@TableLogic`。
- 时间字段配置 `FieldFill`。
- 乐观锁字段使用 `@Version`。

## 7. Service 规范

- Service 接口继承 `IService<Entity>`。
- 实现类继承 `ServiceImpl<Dao, Entity>`。
- 写操作加 `@Transactional(rollbackFor = Exception.class)`。
- 查询使用 `LambdaQueryWrapper`。
- 分页使用 MyBatis-Plus `IPage`。
- Bean 拷贝使用 Hutool `BeanUtil`。
- 异常使用 `BusinessException`。

## 8. Controller 规范

- 使用 `@RestController`。
- 使用 `@RequestMapping` 管理接口前缀。
- 使用 `@Validated`。
- 请求体使用 `@Valid @RequestBody`。
- 返回值使用 `com.crb.ai.model.vo.rbac.CommonResult`。

返回值约定：

- `CommonResult.okData(data)`：成功返回数据。
- `CommonResult.ok()`：成功无数据。
- `CommonResult.failMsg("消息")`：失败消息。
- `CommonResult.fail(businessException)`：异常返回。

## 9. URL 命名规范

使用真实业务语义，避免简单 add、query、delete。

推荐：

- 创建：`/create`
- 分页查询：`/pageQuery`
- 详情：`/detail/{id}`
- 更新：`/update`
- 删除：`/remove`
- 提交审批：`/submitForAudit`
- 审核通过：`/auditPass`
- 批量导入：`/batchImport`

## 10. 自检清单

- Entity 含 `@TableLogic`。
- 时间字段配置 `FieldFill`。
- Service 写操作加 `@Transactional`。
- Controller 使用 RBAC 风格 `CommonResult`。
- DTO 含 `@Valid` 校验和 Swagger 注解。
- URL 使用业务语义命名。
- 有对应数据库迁移 SQL。
- 分页查询使用 `IPage`。
- 查询使用 `LambdaQueryWrapper`。
