const q = (slug, title, difficulty, description, constraints, solution, inputs) => ({
  slug,
  title,
  difficulty,
  description: description.replace(/\n\nHint: [\s\S]*?(?=\n\n(?:Input|Output)\n)/, ''),
  hint: hints[slug],
  solutionNotes: solutionNotes[slug],
  constraints,
  solution: workedSolutions[slug] || solution,
  tests: inputs.map((input, i) => (i >= 2 && i >= inputs.length - 3 ? { input, hidden: true } : { input })),
});
const H = '#include <stdio.h>\n';
const workedSolutions = {
  'hello-world': `#include <stdio.h>

int main(void) {
    printf("Hello, World!\\n");
    return 0;
}`,
  'print-two-lines': `#include <stdio.h>

int main(void) {
    printf("Learning C\\nis fun!\\n");
    return 0;
}`,
  'sum-of-two-integers': `#include <stdio.h>

int main(void) {
    int a, b;
    scanf("%d %d", &a, &b);
    printf("%d\\n", a + b);
    return 0;
}`,
  'echo-an-integer': `#include <stdio.h>

int main(void) {
    int n;
    scanf("%d", &n);
    printf("You entered: %d\\n", n);
    return 0;
}`,
  'difference-of-two-numbers': `#include <stdio.h>

int main(void) {
    int a, b;
    scanf("%d %d", &a, &b);
    printf("%d\\n", a - b);
    return 0;
}`,
  'print-a-star-box': `#include <stdio.h>

int main(void) {
    printf("*****\\n");
    printf("*****\\n");
    printf("*****\\n");
    return 0;
}`,
  'next-year-age': `#include <stdio.h>

int main(void) {
    int age;
    scanf("%d", &age);
    printf("Next year you will be %d.\\n", age + 1);
    return 0;
}`,
  'print-character-twice': `#include <stdio.h>

int main(void) {
    char character;
    scanf(" %c", &character);
    printf("%c%c\\n", character, character);
    return 0;
}`,
  'product-of-three-numbers': `#include <stdio.h>

int main(void) {
    int a, b, c;
    scanf("%d %d %d", &a, &b, &c);
    printf("%d\\n", a * b * c);
    return 0;
}`,
  'reverse-two-numbers': `#include <stdio.h>

int main(void) {
    int a, b;
    scanf("%d %d", &a, &b);
    printf("%d %d\\n", b, a);
    return 0;
}`,
  'average-of-three-numbers': `#include <stdio.h>

int main(void) {
    int a, b, c;
    scanf("%d %d %d", &a, &b, &c);
    printf("%.2f\\n", (a + b + c) / 3.0);
    return 0;
}`,
  'rectangle-area-and-perimeter': `#include <stdio.h>

int main(void) {
    int length, width;
    scanf("%d %d", &length, &width);

    printf("Area: %d\\n", length * width);
    printf("Perimeter: %d\\n", 2 * (length + width));
    return 0;
}`,
  'seconds-to-hours-minutes-seconds': `#include <stdio.h>

int main(void) {
    int seconds;
    scanf("%d", &seconds);

    int hours = seconds / 3600;
    int minutes = seconds % 3600 / 60;
    int remainingSeconds = seconds % 60;

    printf("%d hours %d minutes %d seconds\\n",
           hours, minutes, remainingSeconds);
    return 0;
}`,
  'sum-of-digits-of-three-digit-number': `#include <stdio.h>

int main(void) {
    int number;
    scanf("%d", &number);

    int hundreds = number / 100;
    int tens = number / 10 % 10;
    int ones = number % 10;

    printf("%d\\n", hundreds + tens + ones);
    return 0;
}`,
  'ascii-code-of-character': `#include <stdio.h>

int main(void) {
    char character;
    scanf(" %c", &character);

    printf("%d\\n", character);
    printf("%c\\n", character + 1);
    return 0;
}`,
  'print-simple-receipt': `#include <stdio.h>

int main(void) {
    int price, quantity;
    scanf("%d %d", &price, &quantity);

    int total = price * quantity;
    printf("Price: %d\\n", price);
    printf("Quantity: %d\\n", quantity);
    printf("Total: %d\\n", total);
    return 0;
}`,
  'pencils-and-pens-total': `#include <stdio.h>

int main(void) {
    int pencilPrice, pencils, penPrice, pens;
    scanf("%d %d %d %d", &pencilPrice, &pencils, &penPrice, &pens);

    int total = pencilPrice * pencils + penPrice * pens;
    printf("Total: %d\\n", total);
    return 0;
}`,
  'add-minutes-to-time': `#include <stdio.h>

int main(void) {
    int hour, minute, addedMinutes;
    scanf("%d %d %d", &hour, &minute, &addedMinutes);

    int totalMinutes = (hour * 60 + minute + addedMinutes) % 1440;
    int newHour = totalMinutes / 60;
    int newMinute = totalMinutes % 60;

    printf("%02d:%02d\\n", newHour, newMinute);
    return 0;
}`,
  'reverse-three-digit-number': `#include <stdio.h>

int main(void) {
    int n;
    scanf("%d", &n);

    int hundreds = n / 100;
    int tens = n / 10 % 10;
    int ones = n % 10;

    printf("%d%d%d\\n", ones, tens, hundreds);
    return 0;
}`,
  'coin-change-count': `#include <stdio.h>

int main(void) {
    int amount;
    scanf("%d", &amount);

    int quarters = amount / 25;
    amount = amount % 25;
    int dimes = amount / 10;
    amount = amount % 10;
    int nickels = amount / 5;
    int pennies = amount % 5;

    printf("25: %d\\n", quarters);
    printf("10: %d\\n", dimes);
    printf("5: %d\\n", nickels);
    printf("1: %d\\n", pennies);
    printf("Total: %d\\n", quarters + dimes + nickels + pennies);
    return 0;
}`,
};
const hints = {
  'hello-world': 'Use `printf` with a string literal. Include the newline in the printed text.',
  'print-two-lines': 'You can print both pieces in one `printf` using `\\n`, or use two print calls.',
  'sum-of-two-integers': 'Read both values with `scanf`, then add the two variables.',
  'echo-an-integer': 'Read one integer into a variable, then print the label and value with `%d`.',
  'difference-of-two-numbers': 'Keep the input order: subtract the second value from the first.',
  'print-a-star-box': 'Use printf three times. Each call prints one row of five stars and then a new line.',
  'next-year-age': 'Read the age with scanf, then print age + 1 inside the sentence.',
  'print-character-twice': 'Read one character with `%c` and pass it to two `%c` placeholders.',
  'product-of-three-numbers': 'Read three integers and multiply all three values together.',
  'reverse-two-numbers': 'Read both values, then print the second variable before the first.',
  'average-of-three-numbers': 'Add the values, divide by `3.0` to keep a fractional result, and format to two decimals.',
  'rectangle-area-and-perimeter': 'Area is length times width. Perimeter is 2 times (length plus width).',
  'seconds-to-hours-minutes-seconds': 'Extract hours with division by 3600; use remainders to get the remaining minutes and seconds.',
  'sum-of-digits-of-three-digit-number': 'Use division and remainder: hundreds are `n / 100`, tens are `n / 10 % 10`, and ones are `n % 10`.',
  'ascii-code-of-character': 'A `char` can be printed as a number with `%d`; adding one gives the next ASCII character.',
  'print-simple-receipt': 'Read price and quantity, calculate their product, then print each labeled line in the requested order.',
  'pencils-and-pens-total': 'Multiply each price by its count, then add the two amounts together.',
  'add-minutes-to-time': 'Convert the time to total minutes, add the offset, wrap with `% 1440`, then split into hours and minutes.',
  'reverse-three-digit-number': 'Get the hundreds with n / 100, the tens with n / 10 % 10 and the ones with n % 10. Then print ones, tens, hundreds.',
  'coin-change-count': 'Take one coin at a time, largest first. Division tells how many fit, and the remainder (%) is what is left for the next coin.',
};
const solutionNotes = {
  'hello-world': 'Include `stdio.h` for `printf`. Print the exact requested text and a newline with `\\n`.',
  'print-two-lines': 'A newline escape separates the two lines. Keep spelling, punctuation, and capitalization exact.',
  'sum-of-two-integers': 'Read both integers with `scanf`, add them, and print the sum followed by a newline.',
  'echo-an-integer': 'Read one integer into `n`, then use `%d` to insert it after the required label.',
  'difference-of-two-numbers': 'Read `a` and `b` in order. The requested result is `a - b`, not the reverse.',
  'print-a-star-box': 'Each printf call prints one row of five stars followed by a newline, so three calls make the three rows.',
  'next-year-age': 'Adding 1 to the age gives next year, and %d puts that number inside the sentence.',
  'print-character-twice': 'The leading space in the `%c` scan format skips whitespace. Two `%c` placeholders print the character twice.',
  'product-of-three-numbers': 'Read all three integers and multiply them. The stated bounds keep the product within an `int`.',
  'reverse-two-numbers': 'Both inputs are read normally; the output format prints `b` first and `a` second.',
  'average-of-three-numbers': 'Adding the integers gives the numerator. Dividing by `3.0` performs floating-point division, and `%.2f` prints two decimal places.',
  'rectangle-area-and-perimeter': 'Multiplying the two sides gives the area. Adding them and doubling gives the distance around the rectangle.',
  'seconds-to-hours-minutes-seconds': 'Integer division by 3600 gives hours. Remainders remove full hours and minutes to get each remaining part.',
  'sum-of-digits-of-three-digit-number': 'Integer division extracts the hundreds digit; `%` isolates the tens and ones digits. Add the three values.',
  'ascii-code-of-character': 'A character is promoted to an integer for `%d`. Adding one produces the next character for `%c`.',
  'print-simple-receipt': 'Multiply price by quantity for the total. Print all three lines with their exact labels and order.',
  'pencils-and-pens-total': 'Each item costs price times count. Adding the two item totals gives the bill.',
  'add-minutes-to-time': 'Represent the time as minutes since midnight, add `k`, and wrap within a day using `% 1440`. Divide and take the remainder to format hours and minutes.',
  'reverse-three-digit-number': 'Division and remainder pull the three digits apart. Printing them in the opposite order reverses the number, and keeps a leading zero if there is one.',
  'coin-change-count': 'For each coin, division gives how many fit and the remainder carries on to the next smaller coin. Add the four counts for the total.',
};

export default [
  q('hello-world', 'Hello World', 'Easy',
    'Every C journey starts with a first program. Write a program that prints exactly `Hello, World!` followed by a new line.\n\nHint: use `printf()` from `<stdio.h>`.\n\nInput\nThe program takes no input.\n\nOutput\nPrint `Hello, World!` on one line.',
    ['The program takes no input.', 'Output must match exactly, including capitalization and punctuation.'],
    H + 'int main(void) { printf("Hello, World!\\n"); return 0; }', ['', '', '', '']),
  q('print-two-lines', 'Print Two Lines', 'Easy',
    'Print the text `Learning C` on the first line and `is fun!` on the second line.\n\nHint: `\\n` inside a string moves to a new line.\n\nInput\nNo input.\n\nOutput\nTwo lines exactly as described.',
    ['No input is given.'],
    H + 'int main(void) { printf("Learning C\\nis fun!\\n"); return 0; }', ['', '', '', '']),
  q('sum-of-two-integers', 'Sum of Two Integers', 'Easy',
    'Read two integers and print their sum.\n\nHint: use `scanf("%d", &a);` to read an integer.\n\nInput\nTwo integers separated by a space.\n\nOutput\nA single integer: their sum.',
    ['-10000 <= a, b <= 10000'],
    H + 'int main(void) { int a, b; scanf("%d %d", &a, &b); printf("%d\\n", a + b); return 0; }',
    ['3 5', '-4 10', '0 0', '-10000 -10000', '10000 10000']),
  q('echo-an-integer', 'Echo an Integer', 'Easy',
    'Read one integer and print it back as `You entered: N`, where N is the number.\n\nInput\nA single integer.\n\nOutput\nOne line: `You entered: ` followed by the integer.',
    ['-1000000 <= N <= 1000000'],
    H + 'int main(void) { int n; scanf("%d", &n); printf("You entered: %d\\n", n); return 0; }',
    ['42', '-7', '0', '1000000', '-1000000']),
  q('difference-of-two-numbers', 'Difference of Two Numbers', 'Easy',
    'Read two integers `a` and `b` and print `a - b`.\n\nInput\nTwo integers separated by a space.\n\nOutput\nOne integer: a minus b.',
    ['-100000 <= a, b <= 100000'],
    H + 'int main(void) { int a, b; scanf("%d %d", &a, &b); printf("%d\\n", a - b); return 0; }',
    ['10 3', '3 10', '0 0', '-100000 100000', '5 5']),
  q('print-a-star-box', 'Print a Star Box', 'Easy',
    'Print a box of stars with 3 rows and 5 columns.\n\nInput\nNo input.\n\nOutput\nThree lines, each containing `*****`.',
    ['No input is given.'],
    H + 'int main(void) { printf("*****\\n"); printf("*****\\n"); printf("*****\\n"); return 0; }', ['', '', '', '']),
  q('next-year-age', 'Next Year Age', 'Easy',
    'Read your age as an integer and print how old you will be next year.\n\nInput\nOne integer: the age.\n\nOutput\nOne line: `Next year you will be N.` where N is the age plus one.',
    ['1 <= age <= 120'],
    H + 'int main(void) { int a; scanf("%d", &a); printf("Next year you will be %d.\\n", a + 1); return 0; }',
    ['12', '1', '99', '45', '20']),
  q('print-character-twice', 'Print a Character Twice', 'Easy',
    'Read one character and print it two times in a row on one line.\n\nHint: use `scanf(" %c", &ch);` (the space skips whitespace).\n\nInput\nOne character.\n\nOutput\nThe character repeated twice, e.g. `aa`.',
    ['The character is a letter or digit.'],
    H + 'int main(void) { char c; scanf(" %c", &c); printf("%c%c\\n", c, c); return 0; }',
    ['a', 'Z', '7', 'q', 'M']),
  q('product-of-three-numbers', 'Product of Three Numbers', 'Easy',
    'Read three integers and print their product.\n\nInput\nThree integers separated by spaces.\n\nOutput\nOne integer: the product.',
    ['-100 <= a, b, c <= 100'],
    H + 'int main(void) { int a, b, c; scanf("%d %d %d", &a, &b, &c); printf("%d\\n", a * b * c); return 0; }',
    ['2 3 4', '-1 5 2', '0 9 9', '100 100 100', '-100 100 -100']),
  q('reverse-two-numbers', 'Reverse Two Numbers', 'Easy',
    'Read two integers `a` and `b` and print them in the opposite order, separated by a single space.\n\nInput\nTwo integers separated by a space.\n\nOutput\nOne line: `b a`.',
    ['-1000 <= a, b <= 1000'],
    H + 'int main(void) { int a, b; scanf("%d %d", &a, &b); printf("%d %d\\n", b, a); return 0; }',
    ['1 2', '-5 8', '0 0', '1000 -1000', '7 7']),
  q('average-of-three-numbers', 'Average of Three Numbers', 'Medium',
    'Read three integers and print their average with exactly 2 digits after the decimal point.\n\nHint: divide by `3.0` so the division is not done on integers.\n\nInput\nThree integers separated by spaces.\n\nOutput\nThe average with exactly 2 decimals.',
    ['-1000 <= a, b, c <= 1000'],
    H + 'int main(void) { int a, b, c; scanf("%d %d %d", &a, &b, &c); printf("%.2f\\n", (a + b + c) / 3.0); return 0; }',
    ['1 2 3', '1 1 2', '10 20 25', '0 0 0', '-1000 -1000 -999', '1000 1000 1000']),
  q('rectangle-area-and-perimeter', 'Area and Perimeter of a Rectangle', 'Medium',
    'Read the length and width of a rectangle (two integers) and print its area and its perimeter.\n\nInput\nTwo integers: length and width.\n\nOutput\nTwo lines: `Area: A` and `Perimeter: P`.',
    ['1 <= length, width <= 1000'],
    H + 'int main(void) { int l, w; scanf("%d %d", &l, &w); printf("Area: %d\\nPerimeter: %d\\n", l * w, 2 * (l + w)); return 0; }',
    ['3 5', '1 1', '1000 1000', '12 7', '50 2', '9 9']),
  q('seconds-to-hours-minutes-seconds', 'Seconds to Hours Minutes Seconds', 'Medium',
    'Convert a number of seconds into hours, minutes and seconds.\n\nHint: use `/` and `%`.\n\nInput\nOne integer s.\n\nOutput\nOne line: `H hours M minutes S seconds` using the numbers.',
    ['0 <= s <= 1000000'],
    H + 'int main(void) { int s; scanf("%d", &s); printf("%d hours %d minutes %d seconds\\n", s / 3600, s % 3600 / 60, s % 60); return 0; }',
    ['3661', '59', '0', '1000000', '3600', '86399']),
  q('sum-of-digits-of-three-digit-number', 'Sum of Digits of a Three-Digit Number', 'Medium',
    'Read a three-digit positive integer and print the sum of its digits.\n\nInput\nOne integer n.\n\nOutput\nThe sum of the digits.',
    ['100 <= n <= 999'],
    H + 'int main(void) { int n; scanf("%d", &n); printf("%d\\n", n / 100 + n / 10 % 10 + n % 10); return 0; }',
    ['123', '999', '100', '909', '450']),
  q('ascii-code-of-character', 'ASCII Code of a Character', 'Medium',
    'Read a single character and print its ASCII code as an integer, then the next character in the ASCII table, on a second line.\n\nInput\nOne character (a letter or digit, not `z`, `Z` or `9`).\n\nOutput\nLine 1: the ASCII code. Line 2: the character that follows it.',
    ['The character is a letter or digit other than z, Z, 9.'],
    H + 'int main(void) { char c; scanf(" %c", &c); printf("%d\\n%c\\n", c, c + 1); return 0; }',
    ['A', 'a', '0', 'y', 'B', '5']),
  q('print-simple-receipt', 'Print a Simple Receipt', 'Medium',
    'Read the unit price and quantity of an item (both integers) and print a receipt of three lines:\n`Price: P`\n`Quantity: Q`\n`Total: T`\nwhere T is price times quantity.\n\nInput\nTwo integers: price and quantity.\n\nOutput\nThree lines as shown.',
    ['1 <= price <= 10000', '1 <= quantity <= 1000'],
    H + 'int main(void) { int p, q; scanf("%d %d", &p, &q); printf("Price: %d\\nQuantity: %d\\nTotal: %d\\n", p, q, p * q); return 0; }',
    ['25 4', '1 1', '10000 1000', '99 7', '5 200']),
  q('pencils-and-pens-total', 'Pencils and Pens Total', 'Medium',
    'A shop sells pencils and pens. Read the price and the number bought of pencils, then the price and the number bought of pens (four integers), and print the total bill.\n\nInput\nFour integers: pencil price, pencil count, pen price, pen count.\n\nOutput\nOne line: `Total: T`.',
    ['1 <= price <= 1000', '0 <= count <= 100'],
    H + 'int main(void) { int a, b, c, d; scanf("%d %d %d %d", &a, &b, &c, &d); printf("Total: %d\\n", a * b + c * d); return 0; }',
    ['5 3 10 2', '1 1 1 1', '1000 100 1000 100', '7 0 12 4', '20 5 15 5', '3 9 8 6']),
  q('add-minutes-to-time', 'Add Minutes to a Time', 'Hard',
    'Given a time on a 24-hour clock and a number of minutes to add, print the new time. The time wraps around past midnight.\n\nHint: convert to total minutes, add, then use `%` with 1440 and print with `%02d`.\n\nInput\nThree integers: hour h, minute m, and minutes to add k.\n\nOutput\nThe new time as `HH:MM` with two digits each.',
    ['0 <= h <= 23', '0 <= m <= 59', '0 <= k <= 100000'],
    H + 'int main(void) { int h, m, k; scanf("%d %d %d", &h, &m, &k); int t = (h * 60 + m + k) % 1440; printf("%02d:%02d\\n", t / 60, t % 60); return 0; }',
    ['10 30 45', '23 59 1', '0 0 0', '12 0 1440', '5 7 100000', '9 5 55']),
  q('reverse-three-digit-number', 'Reverse a Three-Digit Number', 'Hard',
    'Read a three-digit number and print its digits in reverse order. Keep every digit, so 120 becomes `021`.\n\nInput\nOne integer n.\n\nOutput\nThe three digits in reverse order, with no spaces.',
    ['100 <= n <= 999'],
    H + 'int main(void) { int n; scanf("%d", &n); printf("%d%d%d\\n", n % 10, n / 10 % 10, n / 100); return 0; }',
    ['123', '100', '905', '999', '450', '370']),
  q('coin-change-count', 'Minimum Coins for Change', 'Hard',
    'You have unlimited coins of value 25, 10, 5 and 1. Given an amount, print how many coins of each kind the greedy method uses (largest coin first), and the total number of coins.\n\nInput\nOne integer amount.\n\nOutput\nFour lines: `25: a`, `10: b`, `5: c`, `1: d`, then a fifth line `Total: t`.',
    ['0 <= amount <= 100000'],
    H + 'int main(void) { int a; scanf("%d", &a); int q = a / 25; a %= 25; int d = a / 10; a %= 10; int n = a / 5; int p = a % 5; printf("25: %d\\n10: %d\\n5: %d\\n1: %d\\nTotal: %d\\n", q, d, n, p, q + d + n + p); return 0; }',
    ['68', '99', '0', '1', '100000', '30']),
];
