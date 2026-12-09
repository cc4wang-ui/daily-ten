# 備用動作示範影片（YouTube Shorts）選片報告

- 範圍：`data/swaps.json` 裡原本沒有示範的 77 個備用動作（健身房／居家 53、伸展 24）。
- 方法：每個動作用 3 組英文關鍵字搜尋 → 只保留 `/shorts/<id>` 回 200 的 Short → 依標題篩選 → 前 2–4 名看 4 張影格（hqdefault、hq1–hq3）→ 在「影格符合口令」的候選中取觀看數最高者。合集、對錯比較、變化比較、名人訓練片段、搞笑片、器材不符（例：居家動作用啞鈴）一律不選。
- 只看了每支影片的 4 張影格，**沒有看完整影片**。
- 驗證（2026-12-09）：77 支選中影片的 `https://www.youtube.com/shorts/<id>` 全部 200、無轉址，`i.ytimg.com/vi/<id>/hqdefault.jpg` 全部 200（77/77）。觀看數是搜尋當下 /shorts 頁面的精確數字。

## 選片總表

| id | 繁中 | 選中 ID | 標題 | 頻道 | 觀看數 | /shorts | 為什麼選它 | 落選的高觀看候選與原因 |
|---|---|---|---|---|---|---|---|---|
| cable-adduction | 滑輪內收 | `epD1DX_-ues` | You Should do this if your gym doesn’t have Hip Adduction Machine ✅ ~ Read Pinned Comment for more | Aakash Wadhwani | 177,381 | https://www.youtube.com/shorts/epD1DX_-ues | 畫面是腳踝扣滑輪、站姿把腿往身體中線收，紅色標示大腿內側，與口令一致。 | 1u0CGdZfjJE（3.9M）是滑輪後踢；peF3NJ2HC34（2.0M）畫面是外展（臀中肌）；SYFKCN6u8dI（182K）是 5 個內側動作合集；KrX9ofkeBHY、8Ir5yQ-T4po 是外展或合集。 |
| sumo-squat | 相撲深蹲 | `j6iEp5B5pX8` | This Is How You Do Sumo Squats with Dumbbells | Fitonomy - Get Fit at Home  | 4,061,956 | https://www.youtube.com/shorts/j6iEp5B5pX8 | 3D 動畫示範寬站距、腳尖外開、持壺鈴的相撲深蹲，並對照膝蓋內夾的錯誤，與口令一致。 | Bt8lsQStck0（3.8M）、aed0XSePG6Y（3.1M）是高腳杯深蹲 vs 相撲深蹲的對比片。 |
| side-lying-adduction | 側躺內收抬腿 | `ic6z5evyrGE` | Inner Thigh Leg Lifts | Body Eclipse LLC | 58,485 | https://www.youtube.com/shorts/ic6z5evyrGE | 側躺、上腿彎曲跨到前方，標題與字卡是 Inner Thigh Leg Lifts（抬下面那隻直腿）；4 張影格幾乎相同，看不到抬腿高點。 | FmU1Oxrwi7w（1.9M）是相撲深蹲＋夾腿的大腿內側合集；TdfRsUbODlM（1.7M）、gvtJGZvZO8E（104K）抬的是上面那隻腿（外展）；DTT2XDB8jaw、blC6RwT5s04 是合集。 |
| band-single-arm-press | 彈力帶單手肩上推 | `Y4P24ldmCi0` | RESISTANCE BAND SINGLE ARM OVERHEAD PRESS - EXERCISE LIBRARY | Tuscaloosa Fitness - Jake Barnett CSCS | 12,267 | https://www.youtube.com/shorts/Y4P24ldmCi0 | 單腳踩彈力帶、單手從肩膀推到頭頂伸直，與口令一致。 | S1Kf4Xi8pxo（336K）與 iK08ZTSrf_0（65K）是啞鈴單手推；3MyylCVHiM8（275K）是彈力帶肩膀合集；1-VfJqjYquQ（226K）是雙手推（已是原動作的影片）；1sJNPsjqom8（82K）是雙手推加拉開。 |
| band-lateral-raise | 彈力帶側平舉 | `__0jIbOwnfI` | Band Lateral Raise | Evan Harrison | 99,602 | https://www.youtube.com/shorts/__0jIbOwnfI | 雙腳踩彈力帶、手肘微彎舉到與肩同高再放下，與口令完全一致。 | Kl3LEzQ5Zqs（20M）、UFcaodmbXd8（3.7M）是啞鈴側平舉；xrBcuPNTxLg、9ilIKuy6B0g、23VoAvqwSzo 是滑輪側平舉；DCw8_gkPnuo（1.5M）、Zaj4eI_9UWo（308K）是合集。 |
| pike-hold-press | 椅子屈體推 | `gOK3XC8Iins` | HSPU Progression - Box Pike Push Up on Feet | Innerbloom CrossFit | 108,021 | https://www.youtube.com/shorts/gOK3XC8Iins | 雙腳放在跳箱上、屁股抬高成倒 V，頭往雙手之間降下再推起，就是腳墊高的屈體推（椅子換成跳箱）。 | eG20L9cl81w、trrQX0R825M、V6BtY3Lt0Ys 等 3M+ 都是腳在地上的一般屈體伏地挺身（另有自己的項目）或進階步驟合集；IzYDo9A3g0Q 是訓練片段；dXMAHlr32NQ（70K）是多種變化比較。 |
| band-reverse-fly | 彈力帶俯身反向飛鳥 | `37ANDr8FJHY` | Banded reverse flies | In Depth Fitness | 26,757 | https://www.youtube.com/shorts/37ANDr8FJHY | 雙腳踩交叉的彈力帶、上身前傾，手臂往兩側打開，與口令一致。 | LsT-bR_zxLo（10.1M）是啞鈴版（已是後三角原影片）；hrXMJIxzGlM（30K）是站直的彈力帶拉開（就是被取代的原動作）；eyb685x0L5Y（28K）、3iTyiV-bg_I（17K）是帶子固定在柱子上站著做，不是踩帶俯身。 |
| prone-y-raise | 俯臥 Y 舉 | `_uvCj0C1NA0` | Prone Y | Daily Workout Builder | 165,515 | https://www.youtube.com/shorts/_uvCj0C1NA0 | 趴在地上、額頭靠滾筒，雙手往前上方成 Y 字抬起，與口令一致。 | cYLucJwoiFI（11.9M）是趴地手臂上舉，但影格有旋轉箭頭，像 Y 舉接掃手的組合動作，無法確認是單純 Y 舉；HvdLRWBprws（684K）、tlcuHSz1TQE（559K）是 Y-T-W 連續組合；BvxuWwQOj_E、M5DeSgxNyKQ 是趴在斜椅上拿啞鈴，不是趴地。 |
| band-external-rotation | 彈力帶肩外旋 | `I9Elw6ukVdE` | Shoulder External Rotation - Band, 2-Arm | Strive PT and Training | 66,119 | https://www.youtube.com/shorts/I9Elw6ukVdE | 手肘貼身彎 90 度、雙手握帶同時往外轉開，標題就是 Band, 2-Arm，與口令一致。 | LNKhfc4CleY（1.4M）、LIi4oJXO-wQ、uWrzNoHkzO8、MDHUJR86A8I 是多動作合集；1cjUbSk37YQ（1.2M）是大力士推舉復健組合，外旋只是一段；7DqYesMRkzU（413K）、dS9ORQCnWsE（253K）是帶子固定在旁邊的單手外旋；FeCio_IImxc（143K）看起來是一手固定、一手外轉。 |
| home-single-leg-rdl | 單腳羅馬尼亞硬舉 | `iRKxRm0zLgA` | How To Do Single Leg Deadlifts For Beginners | Dr. Carl Baird | 422,326 | https://www.youtube.com/shorts/iRKxRm0zLgA | 徒手單腳站、雙手叉腰，屁股往後推、另一腳往後抬，字卡提示髖關節鉸鏈、骨盆不轉，符合居家無器材的口令。 | Wou9zVQrAfs（6.6M）是 RDL vs 直腿硬舉對比；DIY0WvQihEc（5.8M）是 3 種 RDL 變化；s32cCgmRV3I（1.2M）、vGuyEm2KWSI、R_fJ6H3FlVw 拿壺鈴或啞鈴（居家沒有）；v5JFb2AsSVs（996K）以講解為主；Iq1LP6dnf1U（236K）是講話片段。 |
| band-good-morning | 彈力帶早安式 | `rQmkPvfcaSU` | Resistance Band Goodmorning | Nick Forgione | 56,878 | https://www.youtube.com/shorts/rQmkPvfcaSU | 雙腳踩帶、帶子拉到肩頸，屁股往後推、背打直再站起，側面拍攝清楚。 | 無（此動作沒有更高觀看數的相關 Short）。 |
| single-leg-glute-bridge | 單腳臀橋 | `qB_bC7-CQjI` | Single leg glute bridge | Flood City Performance | 736,659 | https://www.youtube.com/shorts/qB_bC7-CQjI | 仰躺屈膝、一腳伸直離地，用踩地那隻腳把屁股推高，與口令一致。 | LORVjN2bg5o（7.4M）、KwHhk-RLiyQ（4.0M）、GI5BtRDTuyc（1.9M）、6TXTf4pGiV0（1.2M）、svzEf5AVEA4（777K）都是雙腳臀橋；lFHZD4X5q0g（899K）是物理治療講解片段。 |
| band-bent-over-row | 彈力帶俯身划船 | `hqFwwv6dFGY` | Band Row Explained #bandexercises #bandworkout #backexercises #backworkout | Claire DeFitt | 475,999 | https://www.youtube.com/shorts/hqFwwv6dFGY | 雙腳踩帶、俯身背打直，雙手把手肘拉到髖部旁，字幕寫明重點，與口令一致。 | -o85-MnlVbg（58 萬）是「三個背部動作」合集，影格只看到擺姿勢；yzCxAbfKImQ 是坐姿划船（原動作影片）；W5CGo5vzbXI 是站姿往前拉的固定點划船。 |
| band-single-arm-row | 彈力帶單手划船 | `0_RaFyFTBjM` | Single Arm Band Rows | Madi Queen | 36,627 | https://www.youtube.com/shorts/0_RaFyFTBjM | 前後腳站、彈力帶踩在前腳下，上身前傾單手往後拉到腰側，與口令一致。 | vu_YDt9nGv4（4.2M）、CXiAwW1lMhs、q65uDGJ9ZPs 是啞鈴單手划船；yIvvQc2Z6uM、9TWiV80cUYs、YQlEqGP-7kc 是滑輪單手划船；hqFwwv6dFGY（476K）是雙手俯身划船；uVT8qEn-5eo（76K）帶子固定在架上，不是踩在腳下。 |
| band-face-pull-seated | 彈力帶坐姿面拉 | `aPiYMB9YFLI` | Resistance Band Seated Face Pull | LGN Lyfestile | 154,129 | https://www.youtube.com/shorts/aPiYMB9YFLI | 坐在地上、彈力帶繞過腳掌，手肘抬高往臉的兩側拉，與口令一致。 | IeOqdw9WI90（24M）、bcaNXuEKPCI、8686PLZB_1Q、I41wK3wTZlo 是站姿滑輪面拉；1s-0WtJMsu8（599K）、Qij3pSB-gNk（183K）是帶子固定在柱子上站著拉。 |
| barbell-curl | 槓鈴彎舉 | `JMT4HmbJadQ` | STOP doing your CURLS like this! | Max Euceda | 10,028,427 | https://www.youtube.com/shorts/JMT4HmbJadQ | 槓鈴彎舉對錯示範：錯誤是手肘往前跑，正確是手肘固定在身側，正好對應口令。 | iWv6bID1I7g（5.4M）是阿諾的舊片段；ez3YoWf62Eg（6.0M）談握距練內外側，非口令重點（可作備選）；KFinlAT6aEo、d2r5TCqnR4Y 是 EZ 槓。 |
| cable-curl | 滑輪彎舉 | `CrbTqNOlFgE` | ✅ The PERFECT Cable Bicep Curl | Andrew Kwong (DeltaBolic) | 3,675,271 | https://www.youtube.com/shorts/CrbTqNOlFgE | 站在滑輪前、手肘鎖在身側（畫面標示上臂固定）往上彎舉，與口令一致。 | 1eLZkOemUOo（6.6M）是啞鈴 vs 滑輪的對比片。 |
| hammer-curl | 錘式彎舉 | `VuEclXR7sZY` | How to Do: Hammer Curls 💪🏽 #workout #armworkout #fitness | Elijah Lawes | 3,972,325 | https://www.youtube.com/shorts/VuEclXR7sZY | 站姿啞鈴掌心相對彎到頂端再完整放下，並對照幅度太小的錯誤，與口令一致。 | lmIo_gVE8T4（10.3M）前段是一般錘式彎舉、後段是講話，標題說「做得更好」，可能是改版做法，無法從影格確認；_aoad2yuP5w（9.8M）是多種彎舉比較；8H5oWMNWWeQ（7.3M）是「Know the difference」比較片，影格看不出比較什麼；L4m4zK5v2Uw（3.3M）是講解錘式彎舉沒用；0EWBnWyJV5U（2.8M）是交叉錘式彎舉。 |
| bird-dog | 鳥狗式 | `L91QMACdA6Q` | Bird dog #exercise #fitness #fitnesslifestyle #workout #birddog | Feier Fitness | 1,314,166 | https://www.youtube.com/shorts/L91QMACdA6Q | 四足跪姿，對側手腳伸直成一直線停住，與口令一致。 | YO9bbyrgJkI（2.0M）是初階到進階的多種變化。 |
| reverse-crunch | 反向捲腹 | `eX9vjAsdWvY` | Reverse Crunch - Proper Form To REALLY Train your Abs! #abs #core | dailyglowwithme | 1,513,882 | https://www.youtube.com/shorts/eX9vjAsdWvY | 仰躺屈膝，用下腹把屁股捲離地面成 C 字，並對照只動到髖屈肌的錯誤，與口令一致。 | 3FYU4bO_HcA（14.4M）是站姿抬膝的捲腹替代動作；LMDYHZnAKV4（4.6M）是每天 100 下捲腹的挑戰紀錄；I-qRngqd2wY（1.3M）是仰躺放腿，不是反向捲腹。 |
| plank-shoulder-tap | 平板撐體點肩 | `eyeuugrpLYA` | How to Do Plank Shoulder Taps #shorts | Well+Good | 626,522 | https://www.youtube.com/shorts/eyeuugrpLYA | 伏地挺身預備姿勢、雙腳打開，單手輪流點對側肩膀，對照屁股左右晃的錯誤，與口令一致。 | pOgz2JkvYV8（44.8M）是多個肩膀動作合集（偽伏地挺身、俄式挺身前傾等）；cYLucJwoiFI（11.9M）是趴地手臂動作；Pkp3SOvipZ0（8.4M）是一般平板撐體對錯，沒有點肩。 |
| reverse-lunge | 後跨步蹲 | `w7pyyqLorJ4` | Do Reverse Lunges Like a Pro: A Simple Step-by-Step Guide | Hinge Health | 259,053 | https://www.youtube.com/shorts/w7pyyqLorJ4 | 徒手、雙手叉腰，一腳往後跨到後膝接近地面再站回，側面拍攝，符合居家無器材的口令。 | EIycwKi4Mfk（11M）是「前傾弓箭步練臀」的改版技巧；38xlLGfguz4、YSuIZ6CbOQs、1mHlkUC5rGY 是前後弓箭步比較；q0XgDzjvDMA（3.7M）站在踏板上做加深版並拿啞鈴；1cS-6KsJW9g（2.2M）看不出是前跨還是後跨；mzPFverp8tM（559K）拿啞鈴（居家沒有）。 |
| band-squat | 彈力帶深蹲 | `6rE0IYlMPZA` | Resistance band squat | BUILT BY FITNESS | 242,494 | https://www.youtube.com/shorts/6rE0IYlMPZA | 雙腳踩彈力帶、雙手把帶子拉到肩膀高度往下蹲，與口令一致。 | 2KZ5J3z7Dtw（3.9M）、JH1l2LyAkxY（693K）是彈力帶腿部合集；uEH8EqCHnFA（300K）是深蹲臀部發力講解；ExfeIVSC1HU、Ga4ogr-ji_s 是迷你彈力帶套膝蓋，不是踩帶。 |
| step-up | 椅子登階 | `qHkyUJSQqc8` | Chair step-ups can build strong legs! | Fitonomy Coach | 159,968 | https://www.youtube.com/shorts/qHkyUJSQqc8 | 3D 動畫示範單腳踩上椅子、用上面那隻腳出力站直，畫面就是椅子登階（口令指定椅子）。 | 8q9LVgN2RD4（4.0M）、hmyKV9tUkHc（1.7M）是練股四 vs 練臀的對比；vhrNQLH1GwI（1.1M）踩健身椅、一手拉滑輪扶著；PzDbmqL6qo8、wEnxQmNwans 拿啞鈴或槓片踩跳箱；hP0fGVrVTpo（806K）是椅子動作合集；S9uzCELLo_0（501K）是徒手踩箱子的乾淨示範，但不是椅子，列為備選。 |
| incline-barbell-press | 上斜槓鈴臥推 | `98HWfiRonkE` | The Perfect Incline Bench Press‼️ | Andrew Kwong (DeltaBolic) | 7,292,685 | https://www.youtube.com/shorts/98HWfiRonkE | 上斜椅槓鈴臥推，講握距與手肘角度，最後一格是完整動作，與口令一致。 | xGMqmmn5Z7Q（8.6M）是用肌電圖比較椅子角度的研究講解，影格幾乎都是講話；3VefleakxiQ（4.8M）是 Sam Sulek 訓練片段。 |
| incline-machine-press | 上斜器械推胸 | `hkU6fSHcslw` | Hammer Strength Incline Press. Maquina Hammer pecho superior. #motivation #bench #machine #chest | Virtual Trainer - Jhonbafit | 2,561,857 | https://www.youtube.com/shorts/hkU6fSHcslw | 坐在上斜推胸機（Hammer Strength）上連續推起、慢慢回放，畫面全程是動作示範。 | 8fXfwG4ftaQ（13.7M）是啞鈴上斜臥推（原動作影片）；VXaBbUYMfIs（12.9M）是史密斯機上斜臥推，不是推胸機；xGMqmmn5Z7Q（8.6M）是椅子角度研究講解；i3e4CG5tnfs（2.7M）4 格裡 3 格是講話。 |
| incline-db-fly | 上斜啞鈴飛鳥 | `kIpagzRxFPo` | incline fly ／ Incline Bench fly dumbbell workout ／ chest workout ／ chest exercise #shorts #gym #like | Grow Your Muscles | 1,737,486 | https://www.youtube.com/shorts/kIpagzRxFPo | 上斜椅啞鈴飛鳥，手肘微彎張開到胸口拉伸再夾回，教練在旁指導，影格全程是此動作。 | 8fXfwG4ftaQ（13.7M）是上斜推（原動作影片）；f7XwzvAhR8Y（9.1M）是推胸口令；rk8YayRoTRQ（7.4M）是平板飛鳥；3VefleakxiQ、rxKKwCSIbns 是 Sam Sulek 片段；KoGL5rwXy1U（1.4M）是啞鈴 vs 滑輪比較。 |
| assisted-pull-up | 器械輔助引體向上 | `b3L_d3zACC0` | If you Have this Assisted Pull-ups Machine at your Gym… USE IT | TylerPath | 2,233,097 | https://www.youtube.com/shorts/b3L_d3zACC0 | 雙腳踩在輔助引體機的踏板上借力往上拉，字卡提示腿伸直，與口令（膝蓋或腳踩輔助墊）一致。 | oD2ohgW30fQ（2.6M）是在討論初學者該不該先做反手引體，不是輔助機。 |
| machine-pulldown | 器械下拉 | `3q1Zsi3vkjo` | LAT PULLDOWN MACHINE TUTORIAL 💪🏼 // Build your lats (sides of your back). #planetfitness | KevTheTrainer | 486,132 | https://www.youtube.com/shorts/3q1Zsi3vkjo | 器械式下拉機（握把式，不是滑輪）教學，坐姿把把手往下拉、擠背，與口令一致。 | bNmvKpJSWKM（16.4M）、diBoTD4-uG8、PWewQAK6_mc 等是滑輪下拉（原動作）；0QN8jx2nEQc（4.5M）是高位划船機展示；h_ZFqKXQbyI（494K）是單手的下拉機替代做法。 |
| straight-arm-pulldown | 滑輪直臂下拉 | `hAMcfubonDc` | The Perfect Straight Arm Pulldown | Andrew Kwong (DeltaBolic) | 4,794,958 | https://www.youtube.com/shorts/hAMcfubonDc | 滑輪直槓、手臂打直，用背闊把槓往下壓到大腿，與口令一致。 | 無（觀看數最高的就是相符的示範）。 |
| machine-lateral-raise | 器械側平舉 | `Zi9nYtLsuz0` | Freemotion Lateral Raise Machine | Etage Athletic Club | 372,429 | https://www.youtube.com/shorts/Zi9nYtLsuz0 | 坐姿側平舉機教學：調整護墊位置、手臂舉到與肩同高、慢慢放下，與口令一致。 | Kl3LEzQ5Zqs（20M）、mRfJZsn5DYY（4.4M）、UFcaodmbXd8 是啞鈴；lMJUXEvcMkQ、23VoAvqwSzo 是滑輪；-a8osFsiWlI（776K）前段是站姿側平舉機，但標題說「更好的用法」、最後一格趴在機器上，可能是改版用法，列為備選；l89vNiySZ-Q（463K）示範反著坐的非典型用法。 |
| cable-lateral-raise | 滑輪側平舉 | `f_OGBg2KxgY` | Stop Messing Up Lateral Raises (Easy Fix) | Jeff Nippard | 13,059,963 | https://www.youtube.com/shorts/f_OGBg2KxgY | 單手滑輪側平舉，從身體對側拉過來、手臂往側上方帶，畫面有 3 個要點字卡，與口令一致。 | KVauca12MF4（9.0M）主張不要側傾、改雙手交叉滑輪，與口令（身體微側）相反；xrBcuPNTxLg（8.7M）從單手版改成雙手同時做；r6J9KmxrQfM（7.2M）是啞鈴。 |
| lying-lateral-raise | 躺姿側平舉 | `KsoFrzJrd2E` | Incline Side-Lying Lateral Raise | Testosterone Nation | 92,021 | https://www.youtube.com/shorts/KsoFrzJrd2E | 側躺在斜椅上，啞鈴從身體前下方往側上方舉起再慢放，是常見的側躺側平舉做法。 | HeovYNoZDRg（18.1M）、Bcr6WBc2WKc（13.3M）是站姿啞鈴側平舉；XQCn3ywQkuY（14.3M）是阿諾《Pumping Iron》舊片段的推文截圖，非教學；kyu-Xk6d2W4 是 Sam Sulek 片段；GHCJJyeZJr0（108K）是老照片剪輯；U5wTk6laXB4（86K）可用但觀看數較低。b46W_na8odI（52K）是側躺在地上的做法，最貼近口令「從大腿旁」，列為備選。 |
| seated-leg-curl | 坐姿腿後彎舉 | `xdbEG3xGLI8` | ✅ The PERFECT Seated Leg Curl Tips | Andrew Kwong (DeltaBolic) | 9,272,860 | https://www.youtube.com/shorts/xdbEG3xGLI8 | 坐姿腿後彎舉機，腳跟往下往後勾、對照屁股離開座椅的錯誤，與口令一致。注意：這支已是 leg-curl 原動作的影片，若要不同影片請用備選 _lgE0gPvbik。 | Lh3iMIcbkBQ（2.7M）是研究講解；FMCq0hT3KRU（2.5M）是俯臥腿後彎舉。 |
| lying-leg-curl | 俯臥腿後彎舉 | `FMCq0hT3KRU` | 1 Leg Curl Mistake To Avoid ❌ | Sean Nalewanyj Shorts | 2,525,863 | https://www.youtube.com/shorts/FMCq0hT3KRU | 趴在俯臥腿彎舉機上勾腳跟，示範膝蓋對準轉軸、屁股不要翹起，與口令一致。 | xdbEG3xGLI8（9.3M）、_lgE0gPvbik（3.8M）是坐姿腿彎舉；Lh3iMIcbkBQ（2.7M）是研究講解。 |
| single-leg-seated-leg-curl | 單腿坐姿腿後彎舉 | `HsNynjAarZA` | Single Leg Seated Leg Curl | Torben Keller | 48,277 | https://www.youtube.com/shorts/HsNynjAarZA | 坐姿腿彎舉機，一腳伸直放旁邊、另一腳單獨往下勾，正是單腿坐姿腿後彎舉。 | S5S0Eus4mDo（14.9M）是腿伸展機的其他用法合集；xdbEG3xGLI8、_lgE0gPvbik、eKGgmvTVHDg 是雙腿坐姿腿彎舉；IwcLkHuH7iw（83K）、bkwW1flKchc（213K）是站姿單腿彎舉；nifUXwpQShM（36K）是俯臥單腿。 |
| single-leg-extension | 單腿腿前伸展 | `WwTJM8VxpvE` | Single leg extension | Yegrunningclub | 108,369 | https://www.youtube.com/shorts/WwTJM8VxpvE | 腿伸展機上只用一隻腳伸直、另一腳放著不動，畫面字卡就是 Single leg extension。 | S5S0Eus4mDo（14.9M）是腿伸展機的其他用法合集；ztNBgrGy6FQ（10.1M，原動作影片）、b9i5mXA_qsk（7.1M）等是雙腿腿伸展；yloKHFNetiA（808K）是單邊訓練講解；Fap2Uj28eNQ（61K）是講話片段。 |
| bulgarian-split-squat | 保加利亞分腿蹲 | `hlHJKu0XX4c` | Bulgarian split squat TIPS 🍑 #gluteday #glutesworkout #gluteday #bulgariansplitsquats #legday | WORKOUT WITH GINA | 10,907,654 | https://www.youtube.com/shorts/hlHJKu0XX4c | 後腳放在椅凳上、前腳往下蹲再站起，與口令一致。注意：這支已是 home-split-squat 原影片（同一個動作），若健身房版想用不同影片，用備選 uODWo4YqbT8（啞鈴版）。 | 無（觀看數最高的就是相符的示範）。 |
| forward-lunge | 前弓箭步 | `QY39Yt_-wnY` | 📌 Forward Lunge Alignment Tips👌 | SquatCouple | 1,046,719 | https://www.youtube.com/shorts/QY39Yt_-wnY | 標題就是前弓箭步，正面示範往前跨步後膝往下、對照膝蓋內夾的錯誤，與口令一致。 | EIycwKi4Mfk（11M）是「前傾練臀」改版技巧；BYe4uyGF-h4（10.2M）、YASKcL_kO3M（6.8M）、1cS-6KsJW9g（2.2M）是弓箭步站距對錯，看不出是前跨還是後跨；mJilHWIBWO8（8.5M）是原地靜態弓箭步；38xlLGfguz4、YSuIZ6CbOQs、1mHlkUC5rGY 是前後弓箭步比較；jBKQ7Dyxqoo（2.0M）是物理治療講解。 |
| incline-push-up | 上斜伏地挺身（手撐椅子） | `Ws9__60c-LA` | Countertop push-up form check #pushups #officeworkout #deskworkout | Claire DeFitt | 1,528,788 | https://www.youtube.com/shorts/Ws9__60c-LA | 雙手撐在桌緣、身體一直線做上斜伏地挺身，對照屁股下沉的錯誤，與口令（椅子或桌緣）一致。 | CV7maCFpm4E（30.6M）是一年前後對比；LBcQJFyDrr0（30.0M）、SOu-3_YyX2c、NE_wrTe-Jcg 是伏地挺身變化合集；W0GFFzyYUWI、o61Wzn_g-RM 是跪姿伏地挺身；rh-6Svx08Bo 是技巧片。 |
| band-push-up | 彈力帶伏地挺身 | `sspvzK7cWQk` | Resistance Band Push-Ups: Boost Your Strength | Unstoppabl | 126,526 | https://www.youtube.com/shorts/sspvzK7cWQk | 彈力帶繞過上背、兩端握在掌下做伏地挺身（加阻力版），與口令一致。 | sBfvD97MZWc（5.9M）、r6wW6B7l7xw（323K）是彈力帶輔助（墊在胸下讓它變簡單），方向相反；NR4EKlYLzMc（1.3M）是加難 vs 變簡單的比較，影格多為輔助版；5NFvccpz4nY（798K）是彈力帶胸部合集。 |
| pike-push-up | 屈體伏地挺身 | `eG20L9cl81w` | Pike Push Ups Made Easy (3 Steps) | Stozfit | 3,465,064 | https://www.youtube.com/shorts/eG20L9cl81w | 地上屈體伏地挺身：屁股抬高成倒 V、頭往雙手前方降下再推起，分步驟並對照錯誤姿勢。 | 無（觀看數最高的就是相符的示範）。 |
| dumbbell-rdl | 啞鈴羅馬尼亞硬舉 | `oQwnGfZFfzw` | Romanian Deadlift mistakes! Right✅ vs Wrong❌ ／ GAZI FITNESS #gym #shorts | GAZI FITNESS | 7,259,032 | https://www.youtube.com/shorts/oQwnGfZFfzw | 啞鈴羅馬尼亞硬舉對錯示範：啞鈴貼腿下放、屁股往後推、背打直，與口令一致。 | 無（觀看數最高的就是相符的示範）。 |
| barbell-rdl | 槓鈴羅馬尼亞硬舉 | `5rIqP63yWFg` | RDL Tutorial: 3 Simple Steps | Davis Diley | 11,663,403 | https://www.youtube.com/shorts/5rIqP63yWFg | 槓鈴貼腿下到小腿中段、屁股往後推、背打直，三步驟教學，與口令一致。注意：這支已是 rdl 原動作的影片（同一個動作），若要不同影片請用備選 d-hn_0sEpRQ。 | oQwnGfZFfzw（7.3M）、CBOhr6H7BEY（6.9M）、_TchJLlBO-4（5.6M）是啞鈴；Wou9zVQrAfs、up0sPrYCTkI 是 RDL vs 其他硬舉比較；g5u75sgpn04（4.8M）槓片每下都放回地面，比較像傳統硬舉。 |
| single-leg-rdl | 單腿羅馬尼亞硬舉 | `R_fJ6H3FlVw` | How To: Single Leg RDL | Summit Performance Club | 662,469 | https://www.youtube.com/shorts/R_fJ6H3FlVw | 單手拿啞鈴、一腳往後抬，啞鈴貼著支撐腳慢慢下放，有講解與完整示範，與口令一致。 | CBOhr6H7BEY（6.9M）、DIY0WvQihEc（5.8M）是雙腳 RDL 或多種變化；s32cCgmRV3I（1.2M）動作正確但用壺鈴（口令是啞鈴），列為備選；v5JFb2AsSVs（996K）以講解為主；vGuyEm2KWSI（836K）是後腳點地的 B 字站姿；zbrYkhpRC9E（670K）是同側／對側持鈴比較片（列為備選）。 |
| goblet-squat | 高腳杯深蹲 | `lRYBbchqxtI` | 📌HOW TO DO A GOBLET SQUAT | SquatCouple | 6,660,203 | https://www.youtube.com/shorts/lRYBbchqxtI | 啞鈴直立抱在胸前蹲到大腿與地面平行，正面與側面對照錯誤姿勢，與口令一致。 | 6M-wbbh1W70（5.7M）影格幾乎都是講話；Bt8lsQStck0（3.8M）是高腳杯 vs 相撲深蹲比較。 |
| smith-squat | 史密斯深蹲 | `iKCJCydYYrE` | ✅ The PERFECT Smith Machine Squat | Andrew Kwong (DeltaBolic) | 4,382,243 | https://www.youtube.com/shorts/iKCJCydYYrE | 史密斯機深蹲教學：手肘位置、腳站在槓的前方、膝蓋順著腳尖蹲下，與口令一致。 | PPmvh7gBTi0（15.4M）是槓鈴深蹲（原動作影片）；OwGx43UO_0Y（4.9M）是史密斯腿部動作合集；bWtl0N8pJKA（4.7M）是腳位前後比較（練臀 vs 練腿），比照腿推「腳位對比」的前例不選；UOhEq8-6iNk、NxCntzwABlY 是變化比較。 |
| rope-pushdown | 繩索下壓 | `u36jNfqh8_U` | Carve your Body with Rope Pushdowns ⚠️ #triceps | Hazzytrainer | 5,175,448 | https://www.youtube.com/shorts/u36jNfqh8_U | 畫面清楚是繩索把手、上臂貼身下壓，標題就是 rope pushdown。 | Rc7-euA8FDI（787 萬）主題是錯誤示範；1FjkhpZsaxc（650 萬）畫面看不出是繩索還是直槓。 |
| lying-tricep-extension | 仰臥三頭伸展 | `K3mFeNz4e3w` | ✅ The Perfect Lying Triceps Extension (DO THIS!) | Andrew Kwong (DeltaBolic) | 5,805,717 | https://www.youtube.com/shorts/K3mFeNz4e3w | 平躺在板凳上用槓鈴，上臂固定、槓降到額頭再伸直，與口令一致。 | THqN40NcT8M（578 萬）是「兩個動作」合集；iuYB_fLp26Q、Q2cA5xv2rSs 用啞鈴不是槓鈴；OQ4TWXkZjTc 影格全是講話。 |
| machine-tricep-press | 器械三頭下壓 | `VjtZbR05yWs` | The Best dip machines have THIS | TylerPath | 1,297,174 | https://www.youtube.com/shorts/VjtZbR05yWs | 坐姿三頭下壓機（seated dip machine）的示範：手肘往後固定、往下壓到底。 | Rc7-euA8FDI、4NWWB0f0vzQ 等高觀看是滑輪下壓不是器械；r1Ff4md_kQU（134 萬）是錯誤示範＋講話；2NOglxsG1wE 是對錯對照分割畫面。 |
| seated-cable-row-wide | 坐姿滑輪划船（手肘外展） | `Ut6WMPqBcU8` | THIS is how you PROPERLY train your upper back on a seated cable row | TylerPath | 664,796 | https://www.youtube.com/shorts/Ut6WMPqBcU8 | 坐姿滑輪划船，畫面字幕就是「手肘外張、練上背」，與口令一致。 | eA6JBY6PV4A（543 萬）、vqPY3fDessY、S5jNFL_jzBU、V9-Pcc1wdhk 是握法／變化比較；I3Ia2y_Bh90（231 萬）是一般窄握划船、手肘貼身。 |
| machine-row-wide | 器械划船（手肘外展） | `Kh2WA2Y1M0k` | Machine seated row | James Gardner Personal Training | 1,022,793 | https://www.youtube.com/shorts/Kh2WA2Y1M0k | 胸靠器械划船、寬握，拉到底時手肘明顯外張，最貼近口令。 | fgSyNdEsqlM、czoQ_ncuqqI、2ByilQ4NaAs 是啞鈴划船不是器械；d8gIy2XsFBE（326 萬）是旋轉把手，影格看不出手肘外張，列為備選；FVyVvApcyZY（252 萬）四格有三格是講話。 |
| barbell-row-wide | 槓鈴划船（手肘外展） | `phVtqawIgbk` | ✅ The PERFECT Barbell Row | Andrew Kwong (DeltaBolic) | 4,863,634 | https://www.youtube.com/shorts/phVtqawIgbk | 俯身槓鈴划船、寬握，畫面標出上背（後三角、斜方），與「手肘外展練上背」一致。 | Nqh7q3zDCoQ（744 萬）是一般肩寬握划船，看不出手肘外展，列為備選；W0ZVYijgv2o（702 萬）是錯誤示範；7SzAgsAVzMo（400 萬）是握距比較。 |
| seated-cat-cow | 坐姿貓牛式 | `rZqA5XjcnPQ` | Seated Cat-Cow stretch | PostureFlow | 60,947 | https://www.youtube.com/shorts/rZqA5XjcnPQ | 坐在椅子上、雙手放膝，挺胸與拱背交替，正是坐姿貓牛式。 | 2of247Kt0tU（1394 萬）是四足跪姿貓牛式（原動作影片）；UixnUD6rZWE、HgVAA1Tn_qQ 是跪姿對錯比較。 |
| standing-cat-cow | 站姿貓牛式 | `QCH5MsO6llA` | How to: Standing Cat/Cow #howto #fitness #stretchroutine #abworkout #stretch #pilates | TempleWorkN Fitness | 15,560 | https://www.youtube.com/shorts/QCH5MsO6llA | 站著、雙手扶膝，塌腰抬頭與拱背低頭交替，與口令一致。 | 2of247Kt0tU、oMDrs7dPtxI、FyCuSE3mDcc 是四足跪姿；HeIJgeG0Bww（17 萬）手放腰後、標題是 Sexual Yoga；H6DHhAxUY3g 手扶桌子不是扶膝。 |
| quadruped-spinal-wave | 四足跪姿脊椎波浪 | `DByuIK2ihlQ` | Segmental Cat Cow #mobility | Jordan Weber Fitness | 11,203 | https://www.youtube.com/shorts/DByuIK2ihlQ | 四足跪姿、字幕說明從頸到腰一節一節動（segmental cat cow），就是脊椎波浪。 | UixnUD6rZWE（94 萬）是一般貓牛式對錯比較；l3Ze_9iXL-M、-4NnQeVkOjM 是胸椎旋轉；oRK4lISBcVE 是站姿波浪；aug47KlWsN4 是貓牛＋眼鏡蛇＋下犬串連。 |
| standing-forward-fold | 站姿前屈 | `2aMc8AjasuY` | Forward Bending Yoga Pose ✨🧘🏻‍♂️✨ #yoga #firness #gym #18promax #USA | Yoga by girish | 3,415,448 | https://www.youtube.com/shorts/2aMc8AjasuY | 站姿前彎，膝蓋微彎、雙手往腳尖垂，分步驟做深。 | GUrpS57l_I8（548 萬）是講解為何彎不下去，影格多為講話、跪姿和瑜伽磚，不是單純示範。 |
| seated-forward-fold | 坐姿前屈 | `wVdOp3h1nog` | 1 technique to do seated forward fold | Satvic Yoga | 3,522,663 | https://www.youtube.com/shorts/wVdOp3h1nog | 真人坐姿、雙腿伸直、手往腳尖延伸，與口令一致。 | tTlQEfFvMBg（542 萬）是卡通插圖，第一格是錯誤示範、其餘三格幾乎靜止，看不出往前延伸；uZx7tGgEwpI 是「Ego vs Alignment」雙人對照。 |
| child-pose | 兒童式 | `YAmAET3Uomk` | How to do: CHILD'S POSE (BALASANA) #yoga #yogapose #yogatutorials #yogatutorial #yogaforbeginners | Karina Fit | 1,187,135 | https://www.youtube.com/shorts/YAmAET3Uomk | 兒童式教學：跪坐、屁股坐回腳跟、雙手往前延伸。⚠️ 與「下犬＋兒童式」主影片相同，備選 CHk_NNL5cQU 是不同影片。 | VbeOZ8yH_4E（45 萬）以「你做錯了」對錯比較開場；NRndzXZHPl8 是骨骼肌肉動畫，列為備選。 |
| butterfly | 蝴蝶式 | `fUGoCRCn_6A` | Butterfly pose or Baddha Konasana or Titli asana | wingsofyoga 🧘‍♀️ | 2,544,060 | https://www.youtube.com/shorts/fUGoCRCn_6A | 坐姿腳掌相對、手抱腳，最後挺胸往前趴，與口令一致。 | 無更高觀看的候選；kSHtwLxEEHw 是對錯比較。 |
| seated-hip-internal-rotation | 坐姿髖內旋 | `9F_dIXZPsP8` | Seated Hip Internal and External Rotation Assessment | Dan Daly, CSCS | 67,002 | https://www.youtube.com/shorts/9F_dIXZPsP8 | 坐在板凳上、膝蓋彎 90 度，小腿往外、往內擺動，動作與口令完全相同（影片名稱是評估，但示範的就是這個動作）。 | RkkWfy2w-OA（45 萬）是趴姿彈力帶；RGzlh6cRWJY（38 萬）是地板多個等級的合集；GuVJT0TA_10、o1Bd3-QpRwM 是躺姿。 |
| frog-pose | 青蛙式 | `-SJ1pnldEGU` | Frog Stretch | Mark's Daily Apple | 446,650 | https://www.youtube.com/shorts/-SJ1pnldEGU | 四足跪姿、膝蓋往兩側打開，再往後坐、前臂撐地，與口令一致。 | nqfIgokUL08（78 萬）只有側面、看不出膝蓋打開，標題主打「燃燒大腿脂肪」。 |
| supine-figure-four | 仰臥鴿式 | `ckHZyA99Das` | Figure-4 Stretch | Daily Workout Builder | 266,402 | https://www.youtube.com/shorts/ckHZyA99Das | 平躺、一腳踝放另一腿膝上，抱腿往胸口拉，與口令一致。 | 無更高觀看的相關候選。 |
| seated-figure-four | 坐姿鴿式 | `VqzGnOiK-Xo` | Release Tension with the Ultimate Seated Piriformis Stretch ／ Say Goodbye to Sitting Aches! | Dr. Kristie Ennis | 359,206 | https://www.youtube.com/shorts/VqzGnOiK-Xo | 坐在椅子上、一腳踝放另一腿膝上，壓腿後挺胸往前，與口令一致。 | JdfamfltlMY（445 萬）影格是講話、網球按摩的錯誤示範和「按讚追蹤」，看不到坐姿鴿式；dU_mLMozIic（54 萬）是腿放椅面的弓箭步姿勢；HCM0s7kaWYo 是地板坐姿。 |
| standing-figure-four | 站姿鴿式 | `6wUB2mWuSpI` | Standing Figure 4 Desk Stretch | Vital Force Physio | 2,022 | https://www.youtube.com/shorts/6wUB2mWuSpI | 雙手扶桌、一腳踝放另一腿膝上、屁股往後坐，四格都看得到完整動作（觀看數低，但是唯一同時看得到扶物和翹腳的）。 | BBLFDbGvhg8、pjmR5Kacu1w、AI5A1PRYX7E（約 50 萬）是地板／桌上鴿式；ckHZyA99Das 是仰臥；JgglEULJGf0、YWmgKkMuMvg 是腿放在床上；iRjGX2EqIf4 扶桌但看不到翹腳；ZY-kjaw4cRU、fTD3kycnUW8 沒有扶東西，列為備選。 |
| seated-twist | 坐姿扭轉 | `CEGaNMsb8IA` | Seated Spinal Twist | Stretch & Flex UK | 146,803 | https://www.youtube.com/shorts/CEGaNMsb8IA | 坐姿、一腿跨到對側，手肘勾住膝蓋、轉體看向後方，與口令一致。 | 1XTT34Zon98（78 萬）是雙腿大開的坐姿扭轉，不是跨腿抱膝；ElKoMMaTPCM 是仰臥扭轉；L4kDNYVn-d4 是盤腿雙手抱胸轉體。 |
| supine-knee-drop | 仰臥落膝扭轉 | `lyhWPzuGUHc` | Supine Spinal Twist | St. Peter's Health | 31,819 | https://www.youtube.com/shorts/lyhWPzuGUHc | 平躺、雙膝併攏一起倒向一側、雙手張開肩膀貼地，與口令一致（觀看數不高，但高觀看候選都是單腿版）。 | ElKoMMaTPCM（27 萬）、9N3hEtsHpOA（10 萬）是單腳跨過身體的仰臥扭轉，另一腿伸直；S75ngIs0EOY 和多支 knee drop 是膝蓋排列與橄欖球影片，無關。註：仰臥扭轉的主影片 EBMrPbWJIKA 也是雙膝倒向一側的同一動作。 |
| standing-twist | 站姿扭轉 | `CKJhSlc1L6o` | Torso Twist | Wasatch Fit Body | 202,470 | https://www.youtube.com/shorts/CKJhSlc1L6o | 站姿、雙手收在胸前、上身左右轉，與口令最接近（四格看不出骨盆是否完全不動）。 | C9944S-A9WQ（34 萬）是手扶牆扭轉、標題主打瘦肚子；cpFYiCtrauc（22 萬）手舉高、是入門有氧動作，列為備選；Y9mOhKpckRo 是單腳踩椅的雙人瑜伽。 |
| seated-thoracic-rotation | 坐姿胸椎旋轉 | `QOnR-NCHL0w` | Seated Thoracic Rotation | Aubin Grove, Kwinana & Harrisdale Physiotherapy | 36,140 | https://www.youtube.com/shorts/QOnR-NCHL0w | 坐姿、雙手交叉抱胸、膝間夾滾筒固定骨盆，轉體看向後方，與口令一致。 | EBMrPbWJIKA（120 萬）是仰臥下背旋轉（另一個動作的主影片）；VH16GqIiy7Q（15 萬）是坐姿胸椎伸展不是旋轉。 |
| open-book | 仰臥開書式 | `SKapoHxQxuk` | Open Book Stretch | Evolution Physical Therapy & Fitness | 367,590 | https://www.youtube.com/shorts/SKapoHxQxuk | 側躺、雙手合起後上手往後打開、頭跟著轉，與口令一致。 | YFfXqR-uoOs（57 萬）是跪姿胸椎旋轉不是側躺；EMBbza1FO1s（30 萬）是講解骨骼模型；NuDipJO6uck 是跪姿靠牆版（靠牆胸椎開展的備選）。 |
| quadruped-thoracic-rotation | 四足胸椎旋轉 | `l3Ze_9iXL-M` | All-4s Thoracic Spine Rotations | Daily Workout Builder | 368,712 | https://www.youtube.com/shorts/l3Ze_9iXL-M | 四足跪姿、一手放頭後，手肘往下收再轉向天花板，與口令一致。 | NuDipJO6uck（32 萬）是半跪靠牆版；Lfn-Fv_xmmQ 是手臂伸直往上的版本。 |
| doorway-chest-stretch | 門框胸口伸展 | `O8rJw_TmC1Y` | Doorway Chest Stretch - Pectoralis Major and Minor exercise | Rehab Hero | 447,935 | https://www.youtube.com/shorts/O8rJw_TmC1Y | 站在門框中，前臂貼門框、身體往前跨，胸口打開，與口令一致。 | R_XFo9T7waQ（24 萬）是 3D 動畫，列為備選；AxcBup1DR-k（22 萬）是牆角伸展不是門框，且標題宣稱改善頸部駝背。 |
| overhead-reach | 雙手上舉伸展 | `2nUb2k0j8UM` | Overhead Reach | Austin Longevity Clinic | 6,258 | https://www.youtube.com/shorts/2nUb2k0j8UM | 站姿雙手伸直往天花板、胸口往上（⚠️ 四格看不出雙手交握，是最接近的一支）。 | Cka38QWoVeY（81 萬）、crnw1IKWNZY（36 萬）是雙手在背後交握的擴胸；zjohcGhsfEU（36 萬）是三個伸展合集；iPQ2rPyAbl0（10 萬）雙手交握上舉但主要是側彎，列為備選；6WYayFzrEFM（137 萬）是肩膀活動度挑戰測試。 |
| cobra | 眼鏡蛇式 | `smeWGMciNAw` | Correct your cobra pose ….! #workout #yogapose #fitness #trending #shorts | iamashtangi  | 1,400,333 | https://www.youtube.com/shorts/smeWGMciNAw | 俯臥、手掌撐地把胸口抬起、骨盆貼地，四格都是正確示範。 | QxQWFSJ7MwI（213 萬）四格有三格是「Don't do this」錯誤示範；v78qe2QTlvs（171 萬）是老師調整學員的講解；CsEvLrPMN54（159 萬）是進階的國王眼鏡蛇；JjCDPl0Kn0Q（144 萬）是對錯分割畫面。 |
| low-lunge | 低弓箭步 | `a58UBQAmbxo` | How to do Low lunge correctly ✅ (Anjaneyasana) 🙏 #yogatips #yogaathome | YogaCandi | 56,841 | https://www.youtube.com/shorts/a58UBQAmbxo | 低弓箭步（Anjaneyasana）教學：前腿弓步、後腿往後伸長、骨盆往下沉，再雙手上舉。 | ktgtEWGhFd8、2PNT-FFKLgY（百萬級）是單膝跪的髖屈肌伸展（另一項）；qlPg_ejfVK0（46 萬）是後膝離地的跑者弓箭步，但四格有三格在對鏡頭講話；7lGIfjasuNo（25 萬）是對錯比較；EVcnudMqQCE 是上身直立的跪姿版。 |
| half-kneeling-hip-flexor | 單膝跪髖屈肌伸展 | `ktgtEWGhFd8` | How to PROPERLY Perform the Kneeling Hip Flexor Stretch With Good Form (For Tight Hip Flexors) | Gerardi Performance | 1,382,342 | https://www.youtube.com/shorts/ktgtEWGhFd8 | 單膝跪地、骨盆後傾往前推，手放臀部示範髖屈肌伸展，與口令一致。 | tGnVCIhBbkA（1527 萬）影格是坐姿、躺姿等其他動作；2gS8RYc9lus（789 萬）是三個伸展合集；N-bxFBm723M（242 萬）是多個動作講解；1WPQIiZy2ZY（193 萬）是後膝離地的弓箭步且多為講話；XyQ-h5XphDk（144 萬）是趴姿靠牆版。 |
| lunge-twist | 弓箭步轉體 | `peb887Bc0-Q` | Lunge with Twist | Daily Workout Builder | 200,008 | https://www.youtube.com/shorts/peb887Bc0-Q | 徒手弓箭步、雙手在胸前合起，往前腿那側轉體，與口令一致（動態版）。 | EIycwKi4Mfk（1105 萬）、YSuIZ6CbOQs（567 萬）、1mHlkUC5rGY（292 萬）是一般弓箭步技巧／比較，沒有轉體；-Da6KI5_WY0 拿啞鈴；OiG3VsyS384 是單手上舉的開放式扭轉。 |

## 標為 none 的動作

無。77 個動作都找到影格符合口令的 Short。

## 需要注意的選片

### 與現有主影片重複（`data/videos.json`）

| id | 選中 ID | 重複的主動作 | 不同影片的備選 |
|---|---|---|---|
| seated-leg-curl | `xdbEG3xGLI8` | leg-curl | `_lgE0gPvbik` |
| bulgarian-split-squat | `hlHJKu0XX4c` | home-split-squat | `uODWo4YqbT8` |
| barbell-rdl | `5rIqP63yWFg` | rdl | `d-hn_0sEpRQ` |
| child-pose | `YAmAET3Uomk` | down-dog-child | `CHk_NNL5cQU` |

依規則它們是觀看數最高且符合口令的 Short，但和主動作是同一支影片；如果備用動作要用不同影片，改用表中的備選。

### 沒那麼確定的選片（只憑 4 張影格判斷）

- **side-lying-adduction**（`ic6z5evyrGE`）：4 張影格幾乎相同，只能從姿勢判斷是側躺內收。
- **prone-y-raise**（`_uvCj0C1NA0`）：落選的 cYLucJwoiFI（1190 萬）影格看不清楚是不是 Y 字上舉，所以沒選；若確認是，可改用它。
- **hammer-curl**（`VuEclXR7sZY`）：更高觀看的 lmIo_gVE8T4、8H5oWMNWWeQ 看起來是變化／比較片，沒有選。
- **lying-lateral-raise**（`KsoFrzJrd2E`）：選中的是上斜板側躺版；地板側躺版是備選 b46W_na8odI。
- **machine-row-wide**（`Kh2WA2Y1M0k`）：選了看得到手肘外張的 Kh2WA2Y1M0k（102 萬），沒有選觀看較高、旋轉把手的 d8gIy2XsFBE（326 萬）。
- **seated-hip-internal-rotation**（`9F_dIXZPsP8`）：影片標題是「評估」，但示範的動作和口令相同。
- **standing-figure-four**（`6wUB2mWuSpI`）：觀看數只有約 2 千，但這是唯一看得到扶東西＋翹腳完整動作的一支。
- **standing-twist**（`CKJhSlc1L6o`）：四格看不出骨盆是否完全不動。
- **overhead-reach**（`2nUb2k0j8UM`）：雙手伸直上舉，但四格看不出雙手交握；沒有找到完全符合的 Short。
- **low-lunge**（`a58UBQAmbxo`）：口令「後腿伸直」我解讀成瑜伽低弓箭步（後膝著地、後腿往後伸長）；如果指的是後膝離地的跑者弓箭步，備選裡沒有，可考慮 qlPg_ejfVK0（46 萬，但多數畫面在講話）。
- **band-bent-over-row**（`hqFwwv6dFGY`）：原本的 3 組關鍵字只搜到一般影片、0 支 Short，改用加了 shorts 的 3 組關鍵字重搜（picks.json 的 queries 是重搜那組）。

## 整合時的調整（Orchestrator）

`check-repo` 不准兩個動作用同一支影片（youtubeId 不重複）。研究選中的 4 支和原課表動作的影片相同，所以改用研究列在第一個的備選（`/shorts` 與縮圖重新查過皆 200）：

| id | 研究選中（與原動作重複） | 改用 | 頻道 | 觀看數 |
|---|---|---|---|---:|
| seated-leg-curl | `xdbEG3xGLI8`（= leg-curl） | `_lgE0gPvbik` Leg Curl Form Tips (DO THIS!) | Andrew Kwong (DeltaBolic) | 3,798,107 |
| bulgarian-split-squat | `hlHJKu0XX4c`（= home-split-squat） | `uODWo4YqbT8` How to Bulgarian Split Squat \| 3 Simple Steps | Davis Diley | 7,101,921 |
| barbell-rdl | `5rIqP63yWFg`（= rdl） | `d-hn_0sEpRQ` How to Romanian Deadlift (RDL) WITHOUT Back Pain | Squat University | 2,381,687 |
| child-pose | `YAmAET3Uomk`（= down-dog-child） | `CHk_NNL5cQU` Childs Pose Stretch | PostureFlow | 292,198 |

原本選中的那支移到該筆的 `alternates` 第一個。

### 把關第 1 輪後的修正（2026-12-09）

驗收（`reports/qa-demo-shorts-alts-1.md`）判 `child-pose` FAIL：落選的 `VbeOZ8yH_4E` 觀看數比較高，也符合口令。落選理由「以對錯比較開場」和其他選片不一致：D29 與本表都有選中對錯片。

| id | 原本 | 改用 | 頻道 | 觀看數 | 查證 |
|---|---|---|---|---:|---|
| child-pose | `CHk_NNL5cQU`（292,198） | `VbeOZ8yH_4E` Are you doing child’s pose wrong❌?? | Yoga.with.rishika | 448,474 | `/shorts` 200、縮圖 200；4 格中第 2–4 格是跪坐 → 往前趴 → 雙手往前放在墊上，符合口令 |

`CHk_NNL5cQU` 移到 `alternates`。

把關列為「沒證實」的兩筆維持原選：
- `barbell-rdl`：`g5u75sgpn04`（4.79M）4 格中 3 格槓片放在地上、膝蓋彎很多，比較像傳統硬舉；口令是「下到小腿中段」，不採用。
- `step-up`：口令指定椅子（居家沒有跳箱）。`S9uzCELLo_0`（501K）踩的是箱子，不採用。

### 把關第 2 輪後的修正（2026-12-09）

驗收（`reports/qa-demo-shorts-alts-2.md`）判 FAIL：上一輪用「口令指定椅子」否決 step-up 的跳箱片，同一條規則套到 `pike-hold-press`，它選中的卻是跳箱片。

定案的規則：居家動作的口令寫椅子，示範就要用椅子或家裡有的東西，不用健身房跳箱。理由：居家課是給沒有健身房時用的（D31）。

| id | 原本 | 改用 | 頻道 | 觀看數 | 查證 |
|---|---|---|---|---:|---|
| pike-hold-press | `gOK3XC8Iins`（108,021，健身房跳箱） | `MCBTDomXANM` How to do elevated pike pushups | Mark Moser | 37,246 | `/shorts` 200、縮圖 200；4 格都是腳放在家裡的布面椅子上做屈體推，字卡「Elevated Pike Pushups」 |

- `3d-xLoUAP0o`（52,609）腳放在戶外水泥台，不是椅子，不採用。
- 木椅版 `2-yCx001XdA`（5,601）加進 `alternates`。
- `step-up` 照上一輪維持椅子版 `qHkyUJSQqc8`。
