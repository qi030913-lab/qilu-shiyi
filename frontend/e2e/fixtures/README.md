# E2E 上传素材

`05-student-submit.spec.ts` 带图投稿用例使用的本地 JPEG，由 Pillow 合成，无版权负担：

- `field-photo.jpg`：800×450 正常横向图，非低清，预期成为条目封面；
- `field-small.jpg`：320×240 小图，命中后端 `is_low_quality`（宽度 < 400），
  用于验证低清徽章与「低清图不作封面」规则。

再生方式（在 qilu-backend 容器内生成后拷回本目录）：

```bash
docker exec qilu-backend python -c "
from PIL import Image
Image.new('RGB', (800, 450), (96, 128, 88)).save('/tmp/field-photo.jpg', format='JPEG', quality=88)
Image.new('RGB', (320, 240), (150, 96, 64)).save('/tmp/field-small.jpg', format='JPEG', quality=88)
"
docker cp qilu-backend:/tmp/field-photo.jpg qilu-backend:/tmp/field-small.jpg ./
```

上传走 sha256 内容去重，重复执行用例不会产生新的 Media 行；冒烟条目由
`manage.py cleanup_smoke` 按「冒烟条目-」前缀清场（EntryMedia 随条目级联删除）。
