const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');

// Exercise the actual serialized functions against Expo's isolated runtime, not React mocks.
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'musclog-widget-check-'));
try {
  for (const platform of ['android', 'ios']) {
    const registryPath = path.join(temporary, `${platform}.json`);
    const runtimePath = path.join(temporary, `${platform}.js`);
    for (const [script, output] of [
      ['build-layout-registry.mjs', registryPath],
      ['build-bundle.mjs', runtimePath],
    ]) {
      execFileSync(
        process.execPath,
        [require.resolve(`expo-widgets/scripts/${script}`), process.cwd(), platform, output],
        { stdio: 'inherit' }
      );
    }

    const registry = JSON.parse(fs.readFileSync(registryPath, 'utf8')).widgets;
    assert.deepEqual(Object.keys(registry).sort(), [
      'ActivityHeatmap',
      'Cycle',
      'Nutrition',
      'SmartCamera',
    ]);
    const context = vm.createContext({ console });
    vm.runInContext(fs.readFileSync(runtimePath, 'utf8'), context);
    for (const [name, widget] of Object.entries(registry)) {
      context.__expoWidgetLayout = vm.runInContext(`(${widget.layout})`, context);
      const render = (props, widgetFamily = 'systemSmall') => {
        context.props = props;
        context.widgetFamily = widgetFamily;
        return vm.runInContext(
          '__expoWidgetRender(props, {widgetFamily, colorScheme: "dark"})',
          context
        );
      };

      const initial = render(widget.initialProps);
      assert.ok(initial.type, `${platform}/${name} has an initial layout`);
      if (platform === 'android') {
        assert.equal(
          initial.props.target,
          '__expo_widgets_target_0',
          'Native shortcut routing must match the root target'
        );
      }

      const populated = {
        ...widget.initialProps,
        message: '',
        calories: '987',
        calorieTarget: '/ 2000 kcal',
        calorieProgress: 0.49,
        macros: [{ label: 'Protein', value: '42 g', progress: 0.5, color: '#abcdef' }],
        imageUri: 'file:///shared/camera.png',
        // The Cycle widget draws its figure only in the `day` state.
        state: name === 'Cycle' ? 'day' : 'ready',
        value: '12',
        caption: 'Day',
        // The activity widget draws one square per level, in the color of that level.
        title: 'Last 30 days',
        rows: [
          {
            key: 'workouts',
            label: 'Workouts',
            levels: Array.from({ length: 30 }, (_, index) => index % 5),
          },
          {
            key: 'nutrition',
            label: 'Food',
            levels: Array.from({ length: 30 }, (_, index) => (index + 2) % 5),
          },
        ],
        levelColors: ['#000000', '#111111', '#222222', '#333333', '#abcdef'],
      };
      const rendered = JSON.stringify(render(populated));
      const expected = {
        Nutrition: '987',
        SmartCamera: 'camera.png',
        Cycle: '12',
        ActivityHeatmap: '#abcdef',
      }[name];
      assert.ok(rendered.includes(expected), `${platform}/${name} renders its populated data`);
      if (name === 'Nutrition') {
        // iOS intentionally uses the small widget for the ring alone.
        const withMacros =
          platform === 'ios' ? JSON.stringify(render(populated, 'systemMedium')) : rendered;
        assert.ok(withMacros.includes('42 g'));
        assert.ok(withMacros.includes('#abcdef'));
        assert.ok(
          !JSON.stringify(
            render({ ...populated, message: 'Refresh', calories: '—', macros: [] })
          ).includes('987')
        );
      }

      // Older snapshots have no retro styling. Feed the isolated runtime a new snapshot as
      // well, and confirm the plated frame doesn't replace its data or tap target.
      const retro = {
        outline: '#101112',
        plate: '#212223',
        outlineWidth: 2,
        offset: 4,
        cameraFill: '#313233',
        cameraInk: '#414243',
        activity: {
          activeFill: '#aabbcc',
          emptyFill: '#191919',
          cellEdge: '#111000',
          laneFill: '#e1e2e3',
          laneOutline: '#141516',
          lanePlate: '#313131',
          labelFill: '#f1f2f3',
          labelInk: '#121314',
          workoutFill: '#a1e2e3',
          workoutInk: '#151515',
          foodFill: '#dafaaa',
          foodInk: '#131313',
        },
      };
      const styled = render({ ...populated, palette: { ...populated.palette, retro } });
      assert.equal(styled.type, initial.type);
      if (platform === 'android') {
        assert.equal(styled.props.target, initial.props.target);
      } else {
        assert.equal(styled.props.destination, initial.props.destination);
      }

      const styledJson = JSON.stringify(styled);
      for (const token of [retro.plate, retro.outline, expected]) {
        assert.ok(styledJson.includes(token), `${platform}/${name} renders ${token} in retro`);
      }

      assert.ok(!rendered.includes(retro.plate), `${platform}/${name} stays flat by default`);
      if (name === 'ActivityHeatmap') {
        const families = platform === 'ios' ? ['systemSmall', 'systemMedium'] : ['systemSmall'];
        for (const family of families) {
          const styledHeatmap = JSON.stringify(
            render({ ...populated, palette: { ...populated.palette, retro } }, family)
          );
          for (const token of [
            'Last 30 days',
            retro.activity.laneFill,
            retro.activity.labelFill,
            retro.activity.cellEdge,
          ]) {
            assert.ok(
              styledHeatmap.includes(token),
              `${platform}/${family} heatmap renders ${token}`
            );
          }

          if (platform === 'ios') {
            assert.equal((styledHeatmap.match(/"type":"RoundedRectangleView"/g) ?? []).length, 60);
            assert.ok(styledHeatmap.includes('dumbbell.fill'));
            assert.ok(styledHeatmap.includes('fork.knife'));
          }
        }
      }

      if (name === 'SmartCamera') {
        assert.ok(styledJson.includes(retro.cameraFill));
      }

      if (platform === 'ios' && name === 'Nutrition') {
        const styledMedium = JSON.stringify(
          render({ ...populated, palette: { ...populated.palette, retro } }, 'systemMedium')
        );
        assert.ok(styledMedium.includes('42 g'));
        assert.ok(styledMedium.includes(retro.outline));
      }

      console.log(`Verified ${platform}/${name}: initial, populated, and retro rendering`);
    }
  }
} finally {
  fs.rmSync(temporary, { recursive: true, force: true });
}
