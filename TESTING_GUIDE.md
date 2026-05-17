# Unit Testing - Quick Reference Guide

## Files Created/Updated

### Service Test Files
- `src/app/auth/login/login.service.spec.ts` - 5 tests
- `src/app/post/post.service.spec.ts` - 13 tests
- `src/app/opening-post/opening-post.service.spec.ts` - 13 tests

### Component Test Files
- `src/app/auth/login/login.component.spec.ts` - 12 tests (Updated)
- `src/app/auth/logout/logout.component.spec.ts` - 1 test
- `src/app/post/post.component.spec.ts` - 16 tests (Updated)
- `src/app/opening-post/opening-post.component.spec.ts` - 18 tests (Updated)
- `src/app/profile/profile.component.spec.ts` - 15 tests (Updated)
- `src/app/app.component.spec.ts` - 3 tests (Updated)
- `src/app/home/home.component.spec.ts` - 1 test

### Documentation
- `TEST_CASES_SUMMARY.md` - Complete test documentation

---

## Running Tests

### 1. **Run All Tests**
```bash
npm test
```
This opens Karma test runner in your browser and watches for file changes.

### 2. **Run Tests Once (No Watch)**
```bash
npm test -- --watch=false
```
Useful for CI/CD pipelines.

### 3. **Run with Code Coverage Report**
```bash
ng test --code-coverage
```
Coverage report will be generated in `coverage/` directory.

### 4. **Run in Headless Mode (For CI/CD)**
```bash
ng test --watch=false --browsers=ChromeHeadless
```

### 5. **Run Specific Test File**
```bash
ng test --include='**/post.component.spec.ts'
```

### 6. **Run with Chrome Debugger**
```bash
npm test
# Click "Debug" button in Karma window, then open Chrome DevTools (F12)
```

---

## Test Organization

### By Module:
- **Auth**: Login and Logout components with authentication service
- **Post**: Post creation, management, and comments
- **Opening**: Job opening posts with specialized features
- **Profile**: User profile management and file uploads
- **App**: Main application component

### By Type:
- **Service Tests**: HTTP requests, data handling, error management
- **Component Tests**: User interactions, form validation, UI updates
- **Integration Tests**: Multiple components working together

---

## Key Test Patterns Used

### 1. **Service Testing with HttpClientTestingModule**
```typescript
let httpMock: HttpTestingController;
const req = httpMock.expectOne(url);
req.flush(mockData);
```

### 2. **Component Testing with Spies**
```typescript
spyOn(service, 'method').and.returnValue(of(mockData));
expect(service.method).toHaveBeenCalledWith(expectedArgs);
```

### 3. **Form Testing**
```typescript
const mockForm = { valid: true };
component.onSubmit(mockForm);
expect(component.property).toBe(expectedValue);
```

### 4. **Error Handling**
```typescript
service.method.and.returnValue(throwError(() => error));
component.method();
expect(component.errorMessage).toBe('expected message');
```

---

## Expected Test Results

### Total Tests: 97
- ✅ All tests should PASS
- 🎯 Code coverage target: >80%
- ⏱️ Average execution time: 10-15 seconds

### Breakdown:
- **Service Tests**: 31 tests
- **Component Tests**: 66 tests

---

## Continuous Integration

### GitHub Actions Example:
```yaml
- name: Run Tests
  run: npm test -- --watch=false --code-coverage

- name: Upload Coverage
  uses: codecov/codecov-action@v2
  with:
    files: ./coverage/lcov.info
```

### Jenkins Example:
```groovy
stage('Test') {
    steps {
        sh 'npm test -- --watch=false --code-coverage'
        publishHTML([
            reportDir: 'coverage',
            reportFiles: 'index.html',
            reportName: 'Coverage Report'
        ])
    }
}
```

---

## Troubleshooting

### Tests Not Running?
1. Check Node.js version: `node -v` (should be 12+)
2. Install dependencies: `npm install`
3. Clear npm cache: `npm cache clean --force`

### Chrome Not Found?
1. Install Chromium: `npm install --save-dev puppeteer`
2. Use headless mode: `ng test --watch=false --browsers=ChromeHeadless`

### Port Already in Use?
Karma uses port 9876 by default. Change in `karma.conf.js`:
```javascript
port: 9877
```

### Import Errors?
1. Ensure HttpClientTestingModule is imported
2. Check module declarations in TestBed.configureTestingModule
3. Verify all dependencies in providers array

---

## Performance Tips

1. **Use `--no-coverage` for faster tests** (coverage slows down tests)
2. **Run specific test files during development**
3. **Use watch mode during development**
4. **Run full suite before committing**

---

## Additional Resources

- [Angular Testing Guide](https://angular.io/guide/testing)
- [Jasmine Documentation](https://jasmine.github.io/)
- [Karma Documentation](https://karma-runner.github.io/)

---

## Debugging Tests

### In VS Code:
1. Install Debugger for Chrome
2. Add breakpoint in test
3. Run: `ng test --browsers=Chrome`
4. Open Chrome DevTools (F12)

### Console Logging:
```typescript
it('test', () => {
  console.log('Debug info:', variable);
  expect(true).toBe(true);
});
```

---

## Next Steps

1. ✅ Run tests: `npm test`
2. ✅ Review coverage: Check `coverage/index.html`
3. ✅ Add to CI/CD pipeline
4. ✅ Create E2E tests for critical flows
5. ✅ Monitor test execution metrics

---

**Happy Testing! 🎉**
