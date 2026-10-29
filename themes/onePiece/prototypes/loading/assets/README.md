# 路飞交互姿态

- 生成方式：内置 `image_gen`，透明背景。
- 资源：`luffy-poses.png`，1536×1024，三列等宽姿态：扶帽 / 抬头 / 挥手。
- 原图保留于生成工具输出目录；此副本只供当前本地原型使用。
- 透明度检查：边角 alpha 为 0，列间采样 alpha 约为 0–1/255。

## 最终提示词

Use case: illustration-story. Asset type: a transparent three-frame character pose sprite sheet for a very minimal loading screen beside the text Hey One Piece. Create Monkey D. Luffy from One Piece in a refined small anime mascot style, about three heads tall, clean thin charcoal outlines, restrained flat warm colors and subtle shading, black hair, straw hat with red band, red sleeveless vest, blue shorts and sandals, small scar under his left eye. This is ONE sprite sheet, exactly THREE equal-width cells in ONE horizontal row, transparent background. Canvas aspect ratio 3:2; each cell is a portrait column. Each cell contains exactly one full-body Luffy at identical scale and centered within its own column, feet on exactly the same baseline, all limbs fully inside the cell, with generous transparent padding around each silhouette. Left cell: relaxed standing, head slightly lowered, one hand lightly holding the brim of his straw hat. Middle cell: identical stance and character design, head raised looking warmly toward the viewer, hands relaxed, small smile. Right cell: same character standing in same spot with a cheerful grin, one hand raised at head height with open palm greeting the viewer, other hand at his side. Preserve exactly the same head size, hat, outfit, body proportions and foot position between cells. The silhouette should be legible when each character is rendered only 80 pixels tall. No background, no white rectangular panels, no checkerboard baked into the image, no scenery, no text, no labels, no borders, no speech bubbles, no effects, no watermark. Genuinely transparent alpha around all three characters.
