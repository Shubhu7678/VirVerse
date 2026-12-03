// Short starter programs for the playground, so a beginner has something to run and change.
// The first example of each language is also the default code.

const c = [
  {
    id: 'hello',
    title: 'Hello world',
    code: `#include <stdio.h>

int main() {
    printf("Hello VirVerse!\\n");
    return 0;
}
`,
  },
  {
    id: 'input',
    title: 'Add two numbers (input)',
    code: `#include <stdio.h>

int main() {
    int a, b;

    printf("Enter the first number: ");
    scanf("%d", &a);
    printf("Enter the second number: ");
    scanf("%d", &b);

    printf("%d + %d = %d\\n", a, b, a + b);
    return 0;
}
`,
  },
  {
    id: 'if-else',
    title: 'Even or odd (if / else)',
    code: `#include <stdio.h>

int main() {
    int n;
    printf("Enter a number: ");
    scanf("%d", &n);

    if (n % 2 == 0) {
        printf("%d is even\\n", n);
    } else {
        printf("%d is odd\\n", n);
    }
    return 0;
}
`,
  },
  {
    id: 'loop',
    title: 'Multiplication table (for loop)',
    code: `#include <stdio.h>

int main() {
    int n = 7;

    for (int i = 1; i <= 10; i++) {
        printf("%d x %2d = %d\\n", n, i, n * i);
    }
    return 0;
}
`,
  },
  {
    id: 'array',
    title: 'Sum and largest (arrays)',
    code: `#include <stdio.h>

int main() {
    int marks[] = {72, 88, 95, 61, 84};
    int count = sizeof(marks) / sizeof(marks[0]);
    int sum = 0, largest = marks[0];

    for (int i = 0; i < count; i++) {
        sum += marks[i];
        if (marks[i] > largest) largest = marks[i];
    }

    printf("Sum: %d\\n", sum);
    printf("Average: %.1f\\n", (float)sum / count);
    printf("Largest: %d\\n", largest);
    return 0;
}
`,
  },
  {
    id: 'function',
    title: 'Factorial (functions)',
    code: `#include <stdio.h>

long factorial(int n) {
    long result = 1;
    for (int i = 2; i <= n; i++) {
        result *= i;
    }
    return result;
}

int main() {
    for (int n = 1; n <= 10; n++) {
        printf("%2d! = %ld\\n", n, factorial(n));
    }
    return 0;
}
`,
  },
  {
    id: 'pattern',
    title: 'Star triangle (nested loops)',
    code: `#include <stdio.h>

int main() {
    int rows = 5;

    for (int i = 1; i <= rows; i++) {
        for (int j = 1; j <= i; j++) {
            printf("* ");
        }
        printf("\\n");
    }
    return 0;
}
`,
  },
]

const javascript = [
  { id: 'hello', title: 'Hello world', code: 'console.log("Hello VirVerse!")\n' },
  {
    id: 'loop',
    title: 'Multiplication table (for loop)',
    code: `const n = 7

for (let i = 1; i <= 10; i++) {
  console.log(\`\${n} x \${i} = \${n * i}\`)
}
`,
  },
  {
    id: 'array',
    title: 'Sum and largest (arrays)',
    code: `const marks = [72, 88, 95, 61, 84]

const sum = marks.reduce((total, mark) => total + mark, 0)
const largest = Math.max(...marks)

console.log("Sum:", sum)
console.log("Average:", (sum / marks.length).toFixed(1))
console.log("Largest:", largest)
`,
  },
  {
    id: 'object',
    title: 'Objects and functions',
    code: `const student = { name: "Asha", marks: [72, 88, 95] }

function average(numbers) {
  return numbers.reduce((a, b) => a + b, 0) / numbers.length
}

console.log(\`\${student.name} scored \${average(student.marks).toFixed(1)} on average\`)
`,
  },
]

const python = [
  { id: 'hello', title: 'Hello world', code: 'print("Hello VirVerse!")\n' },
  {
    id: 'loop',
    title: 'Multiplication table (for loop)',
    code: `n = 7

for i in range(1, 11):
    print(f"{n} x {i} = {n * i}")
`,
  },
  {
    id: 'list',
    title: 'Sum and largest (lists)',
    code: `marks = [72, 88, 95, 61, 84]

print("Sum:", sum(marks))
print("Average:", round(sum(marks) / len(marks), 1))
print("Largest:", max(marks))
`,
  },
  {
    id: 'function',
    title: 'Factorial (functions)',
    code: `def factorial(n):
    result = 1
    for i in range(2, n + 1):
        result *= i
    return result


for n in range(1, 11):
    print(f"{n}! = {factorial(n)}")
`,
  },
]

export const PLAYGROUND_EXAMPLES = { c, javascript, python }
