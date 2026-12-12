import java.awt.Color;

// ============================================================
// [abstract class] 모든 선수의 부모 클래스
//  - 수업 예제 abstract class MessageSender 와 같은 구조
//  - 직접 new Player(...) 할 수 없고, 반드시 상속해서 사용
//  - implements Drawable : 하위 클래스가 draw()를 완성해야 함
// ============================================================
public abstract class Player implements Drawable {
    private final String name;      // [private] 밖에서 직접 못 바꿈 (캡슐화)
    private final int side;         // 1 = P1, 2 = P2
    protected Color kitColor;       // [protected] 자식 클래스에서 사용
    protected Direction choice;     // 이번 차례에 고른 방향 (아직 안 골랐으면 null)

    static int playerCount = 0;     // [static] 모든 Player 객체가 공유하는 값

    // [constructor overloading] 색을 안 주면 기본색으로 → this(...) 로 다른 생성자 호출
    Player(String name, int side) {
        this(name, side, side == 1 ? new Color(59, 130, 246) : new Color(239, 68, 68));
    }

    Player(String name, int side, Color kitColor) {
        this.name = name;           // [this] 매개변수와 필드 이름이 같을 때 구분
        this.side = side;
        this.kitColor = kitColor;
        playerCount++;
    }

    // [final method] 자식 클래스가 오버라이딩할 수 없음 - 이름 규칙은 고정
    public final String getName() { return name; }

    public final int getSide() { return side; }

    public Direction getChoice() { return choice; }

    void clearChoice() { choice = null; }

    // [abstract method] 몸체 없음 → 사람/CPU 가 각자 다르게 구현 (다형성의 핵심)
    abstract Direction decide();

    boolean isHuman() { return this instanceof Controllable; }

    // [overriding] Object 클래스의 toString 을 재정의
    @Override
    public String toString() {
        return name + (isHuman() ? "" : "(CPU)");
    }
}
