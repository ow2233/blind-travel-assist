-- 办事清单现场勾选：志愿者陪护时勾掉已核验/已办理的材料
ALTER TABLE errand_preps
    ADD COLUMN IF NOT EXISTS checked_items TEXT;
