# 철벽 키퍼 : PK CHAOS — Java Edition

> 웹 3D 버전은 **JavaScript(HTML5 + WebGL)** 로 만들었습니다.
> 이 폴더는 객체지향프로그래밍 수업 내용과 비교하기 위해 **같은 게임 규칙을 Java(Java2D Swing)로 따로 설계한 버전**입니다.
> 3D 웹 버전과는 별개의 프로그램이며, 서로 영향을 주지 않습니다.

- 웹 3D 버전 플레이: https://f7mh22pgdk-ui.github.io/pk-chaos/
- Java 버전 소스: `java/src/` (19개 파일)

![타이틀](screenshots/title.png)
![슛](screenshots/flight.png)

---

## 1. 실행 방법

```bash
cd java/src
javac -encoding UTF-8 *.java
java PKChaos          # 게임 실행 (창)
java PKChaosTest      # 콘솔 테스트 (CPU 대 CPU 1000경기 + 다형성·예외 확인)
```

Eclipse에서는 `src` 안의 파일을 기본 패키지에 넣고 `PKChaos.java`를 실행하면 됩니다. (Java 8 이상)

| 조작 | 왼쪽 | 가운데 | 오른쪽 |
|---|---|---|---|
| P1 (키커·키퍼 공통) | A | S | D |
| P2 (2인용) | ← | ↓ | → |

- 타이틀에서 `1` = 1인용(CPU 대전), `2` = 2인용
- 키커는 **세기 게이지**가 원하는 위치일 때 방향키를 누름 (너무 세면 크로스바 위로 실축)
- 키퍼는 공이 날아오기 전까지 다이빙 방향을 누름
- 5번씩 차고, 동점이면 서든데스

---

## 2. 클래스 구조

```
«interface» Drawable ─ draw(Graphics2D)
«interface» Controllable ─ handleKey(int), keyGuide()

«abstract» Player  implements Drawable
 ├─ «abstract» Kicker
 │    ├─ HumanKicker   implements Controllable
 │    └─ CpuKicker
 └─ «abstract» Keeper
      ├─ HumanKeeper   implements Controllable
      └─ CpuKeeper

«final» Ball       implements Drawable
Goal               implements Drawable
Scoreboard         implements Drawable   (ArrayList 로 기록)
PenaltyGame        규칙·판정·차례 교대
GameOverException  extends Exception
GamePanel          extends JPanel implements KeyListener, ActionListener
PKChaos            main (JFrame)
PKChaosTest        콘솔 테스트 main
enum Direction { LEFT, CENTER, RIGHT }   enum Result { GOAL, SAVE, POST, MISS }
```

---

## 3. 수업 키워드 ↔ 코드 위치

### 3-1. 기말고사 범위 (상속·다형성)

| 키워드 | 사용한 곳 | 설명 |
|---|---|---|
| **extends** | `Kicker extends Player`, `CpuKicker extends Kicker`, `GamePanel extends JPanel`, `GameOverException extends Exception` | 공통 기능은 부모에, 다른 점만 자식에 |
| **super** | `Kicker(...)` → `super(name, side)`, `GameOverException` → `super(message)` | 부모 생성자 호출 (수업 예제 `CheckingAccount` 와 같은 방식) |
| **overriding** | `CpuKicker.decide()`, `HumanKicker.decide()`, `CpuKicker.decidePower()`, `Player.toString()` | 같은 이름의 메소드를 자식이 다시 정의 |
| **final class** | `public final class Ball` | 공은 한 종류뿐 → 상속 금지 |
| **final method** | `Player.getName()`, `Player.getSide()` | 이름 규칙은 자식이 못 바꿈 |
| **abstract class** | `Player`, `Kicker`, `Keeper` | `new Player()` 불가, 반드시 상속해서 사용 (수업 예제 `MessageSender` 와 같은 구조) |
| **abstract method** | `Player.decide()` | 몸체 없음 → 사람/CPU가 각자 완성 |
| **polymorphism** | `PenaltyGame.activePlayers()` 가 `Player[]` 반환, `GamePanel.paintComponent()` 의 `Drawable[] scene` 반복, `PKChaosTest` 의 `Player[] players` | 부모 타입 하나로 서로 다른 객체를 다루고, 같은 `decide()`/`draw()` 호출이 객체마다 다르게 동작 |
| **interface** | `Drawable`, `Controllable` | "할 수 있는 일"만 약속 (수업 예제 `Lendable`) |
| **implements** | `Player implements Drawable`, `HumanKicker extends Kicker implements Controllable`, `GamePanel implements KeyListener, ActionListener` | 상속과 인터페이스 구현을 동시에 (수업 예제 `AppCDInfo extends CDInfo implements Lendable`) |

### 3-2. 중간고사 범위 (클래스 기초)

| 키워드 | 사용한 곳 |
|---|---|
| **class / constructor** | 모든 클래스, 예: `Player(String name, int side, Color kitColor)` |
| **this** | `this.name = name;` (필드와 매개변수 구분), `this(name, side, color)` (다른 생성자 호출) |
| **private** | `Player.name`, `Ball` 의 위치·속도 필드 → getter 로만 접근 (캡슐화) |
| **void** | `draw()`, `update()`, `reset()` 등 |
| **overloading** | 생성자: `Player(name, side)` / `Player(name, side, color)`, `PenaltyGame(boolean)` / `PenaltyGame(k1, g1, k2, g2)`<br>메소드: `Ball.shoot(dir)` / `shoot(dir, power)`, `Scoreboard.record(side, r)` / `record(side, r, shot)` |
| **static** | `Player.playerCount` (모든 객체가 공유하는 선수 수), `Direction.random()` |
| **final (변수·상수)** | `static final double GRAVITY`, `PenaltyGame.ROUNDS`, enum 의 `final private String label` |

### 3-3. 그 밖에 수업에서 배운 것

| 내용 | 사용한 곳 |
|---|---|
| enum (생성자 + 필드) | `Direction("왼쪽", -1)`, `Result("골!")` — 수업 예제 `Season("봄")` 방식 |
| protected (접근 제어자) | `Player.kitColor`, `Player.choice` — 자식 클래스에서만 사용 |
| 예외 처리 (throw / try-catch / 사용자 정의 예외) | `PenaltyGame.record()` 가 끝난 경기면 `throw new GameOverException(...)`, `GamePanel.update()` 에서 `try-catch` |
| ArrayList / 향상된 for 문 | `Scoreboard` 의 결과·슛 방향 기록, `CpuKeeper.favorite()` 에서 `for (Direction d : opponentShots)` |
| Object 클래스 메소드 | `toString()` 오버라이딩 |
| Math 클래스 | `Math.random`, `Math.sin`(게이지), `Math.exp`(공기저항), `Math.min/max` |
| instanceof / 형 변환 | `GamePanel.keyPressed()` 에서 `p instanceof Controllable` → `(Controllable) p` |
| inner enum / 익명 클래스 | `GamePanel.Phase`, `PKChaos.main()` 의 `new Runnable() { ... }` |
| Java2D GUI | `JFrame`, `JPanel.paintComponent`, `Graphics2D`, `GradientPaint`, `AlphaComposite`, `BasicStroke`, `AffineTransform`(키퍼 회전), `Timer`, `KeyListener` |

---

## 4. 웹 3D 버전(JavaScript) vs Java 버전 비교

| 항목 | 웹 3D 버전 (JavaScript) | Java 버전 |
|---|---|---|
| 언어·실행 | HTML5 + JavaScript, 브라우저에서 실행 | Java 8+, `java PKChaos` 로 창 실행 |
| 화면 | WebGL 자체 3D 엔진 + Canvas 2D(UI) | Java2D (`Graphics2D`) 2D 원근 표현 |
| 코드 구조 | **함수 + 객체 리터럴** 중심 (클래스 없음) | **클래스 계층** (abstract → 자식 클래스) |
| 선수 구분 | `if (gameMode === "1p")` 처럼 조건문으로 CPU/사람 분기 | `HumanKicker` / `CpuKicker` 객체를 바꿔 끼우기 (다형성) |
| 게임 루프 | `requestAnimationFrame(loop)` | `javax.swing.Timer(16, this)` → `actionPerformed` |
| 입력 | `keydown` 이벤트 | `KeyListener.keyPressed` |
| 공 물리 | 3D: 중력 + 공기저항 + 회전(마그누스) + 충돌, 240Hz | 2D: 중력(포물선) + 공기저항, 판정은 골라인 도착 순간 |
| 키퍼 | 손·팔·몸통을 캡슐로 나눠 충돌 계산 | 다이빙 방향의 손 닿는 범위로 판정 |
| CPU AI | 사람이 자주 찬 방향을 세서 그쪽으로 다이빙 | 같은 아이디어: `ArrayList<Direction>` 에서 가장 많은 방향 예측 |
| 캐릭터 | Mixamo 3D 모델 + 애니메이션 | `Graphics2D` 도형으로 직접 그림 |
| 코드 양 | 약 5,600줄 + 3D 모델·애니메이션 데이터 | 약 1,000줄, 19개 파일 (주석 포함) |

### 4-1. 같은 기능, 다른 설계 ① — CPU 판단

**JavaScript (웹 3D 버전)**: 함수 안에서 조건과 데이터로 처리

```javascript
// CPU 키퍼: 사람이 자주 차는 쪽으로 뛸 확률을 높임
const sideW = L.adapt ? { "-1": humanStats.side["-1"], "1": humanStats.side["1"] }
                      : { "-1": 1, "1": 1 };
aiKeeperPlan = { dir: Number(pick(sideW)), /* ... */ };
```

**Java 버전**: 부모의 abstract 메소드를 자식 클래스마다 오버라이딩

```java
abstract class Player { abstract Direction decide(); }          // 약속만

class HumanKeeper extends Keeper implements Controllable {
    @Override Direction decide() { return choice; }              // 키 입력 결과
}
class CpuKeeper extends Keeper {
    @Override Direction decide() {                               // 기록을 보고 예측
        if (choice == null) choice = Math.random() < 0.45 ? favorite() : Direction.random();
        return choice;
    }
}
// 게임 쪽은 사람/CPU를 몰라도 됨
for (Player p : game.activePlayers()) p.decide();
```

→ 새 종류의 선수(예: 어려운 CPU)를 추가할 때, Java 버전은 **클래스 하나만 추가**하면 되고 게임 규칙 코드는 그대로입니다.

### 4-2. 같은 기능, 다른 설계 ② — 반투명 그리기

웹 버전에서 실제로 있었던 버그: 해설 자막이 `ctx.globalAlpha`(투명도)를 바꿔 놓고 되돌리지 않아 **게임 시작 때 화면이 깜빡이는 문제**가 있었습니다. (수정 완료)

```javascript
ctx.globalAlpha = 0;      // 바꾼 뒤 되돌리지 않음 → 다음에 그리는 화면 전환 효과가 안 보임
```

Java 버전은 `Graphics2D` **복사본**에 그리고 `dispose()` 해서 설정이 밖으로 새지 않게 설계했습니다.

```java
Graphics2D f = (Graphics2D) g.create();       // 복사본
f.setComposite(AlphaComposite.getInstance(AlphaComposite.SRC_OVER, (float) fade));
f.fillRect(0, 0, W, H);
f.dispose();                                  // 원본 g 의 투명도는 그대로
```

### 4-3. 같은 기능, 다른 설계 ③ — 그리기 대상 묶기

| JavaScript | Java |
|---|---|
| `drawKeeper(); drawBall(); drawKicker(); drawScoreboard();` 함수를 순서대로 호출 | `Drawable[] scene = {goal, keeper, ball, kicker, board};`<br>`for (Drawable d : scene) d.draw(g);` |

---

## 5. 테스트 결과 (`java PKChaosTest`)

```
== 다형성: 같은 decide() 호출, 다른 동작 ==
CPU-A(CPU) → 왼쪽
CPU-B(CPU) → 오른쪽
P1 → 키 입력 대기 (null)
생성된 선수 수 (static playerCount): 3

== CPU 대 CPU 1000경기 ==
골 61.8%  선방 28.2%  골대 5.2%  실축 4.8%
선축 승률 50.9%  서든데스 25.6%

== 예외 처리 ==
잡은 예외: 이미 끝난 경기입니다. (점수 3:0)
```

(무작위라 실행할 때마다 숫자는 조금씩 달라집니다. 선축·후축 승률이 50% 근처라 규칙이 공정합니다.)

---

## 6. 제작 과정

- 웹 3D 버전: 'AI 이해와 활용' 수업 과제로 AI(Claude)를 활용해 제작
- Java 버전: 객체지향프로그래밍 수업 내용(상속, 추상 클래스, 인터페이스, 다형성 등)과 비교하기 위해 같은 규칙을 Java로 다시 설계
