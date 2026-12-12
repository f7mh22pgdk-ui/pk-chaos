// ============================================================
// [extends + overriding] CPU 키커
//  - decide(), decidePower() 를 사람과 "다르게" 구현 → 다형성
// ============================================================
public class CpuKicker extends Kicker {

    CpuKicker(String name, int side) {
        super(name, side);
    }

    @Override
    Direction decide() {
        if (choice == null) {
            // 구석을 더 자주 노림 (가운데 20%, 좌우 40%씩)
            double r = Math.random();
            choice = r < 0.4 ? Direction.LEFT : (r < 0.8 ? Direction.RIGHT : Direction.CENTER);
            power = decidePower();
        }
        return choice;
    }

    @Override
    double decidePower() {
        return 0.55 + Math.random() * 0.4;   // 0.55 ~ 0.95
    }
}
