const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');

// Exercise the actual serialized functions against Expo's isolated runtime, not React mocks.
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'musclog-widget-check-'));
try {
  // Xcode/EAS may hand ExpoWidgets a symlinked project root (macOS /var -> /private/var).
  // Pass that spelling to the real bundlers so a registry path-resolution regression fails CI.
  const linkedProject = path.join(temporary, 'project');
  fs.symlinkSync(process.cwd(), linkedProject, 'junction');
  for (const platform of ['android', 'ios']) {
    const registryPath = path.join(temporary, `${platform}.json`);
    const runtimePath = path.join(temporary, `${platform}.js`);
    for (const [script, output] of [
      ['build-layout-registry.mjs', registryPath],
      ['build-bundle.mjs', runtimePath],
    ]) {
      execFileSync(
        process.execPath,
        [require.resolve(`expo-widgets/scripts/${script}`), linkedProject, platform, output],
        { stdio: 'inherit' }
      );
    }

    const registry = JSON.parse(fs.readFileSync(registryPath, 'utf8')).widgets;
    assert.deepEqual(Object.keys(registry).sort(), [
      'ActivityHeatmap',
      'BalanceScores',
      'Cycle',
      'LogFood',
      'Nutrition',
      'NutritionCompact',
      'SmartCamera',
    ]);
    const context = vm.createContext({ console });
    vm.runInContext(fs.readFileSync(runtimePath, 'utf8'), context);
    for (const [name, widget] of Object.entries(registry)) {
      context.__expoWidgetLayout = vm.runInContext(`(${widget.layout})`, context);
      const render = (props, widgetFamily = 'systemSmall', widgetWidthDp) => {
        context.props = props;
        context.widgetFamily = widgetFamily;
        context.widgetWidthDp = widgetWidthDp;
        return vm.runInContext(
          '__expoWidgetRender(props, {widgetFamily, colorScheme: "dark", widgetWidthDp})',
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

      const balanceRows = [
        {
          key: 'training',
          kind: 'score',
          label: 'Training',
          score: '87',
          caption: 'Strong',
          accessibilityLabel: 'Training: 87 out of 100, Strong',
          tilt: 0,
          expiresAt: 4102444800000,
        },
        {
          key: 'diet',
          kind: 'note',
          label: 'Diet',
          score: '',
          caption: 'Log food to see',
          accessibilityLabel: 'Diet: Log food to see',
          tilt: 0,
          expiresAt: 4102444800000,
        },
      ];
      const populatedBase = {
        ...widget.initialProps,
        message: '',
        calories: '987',
        calorieTarget: '/ 2000 kcal',
        calorieProgress: 0.49,
        macros: [
          { label: 'Protein', shortLabel: 'P', value: '42 g', progress: 0.5, color: '#abcdef' },
        ],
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
      const populated =
        name === 'BalanceScores'
          ? { ...populatedBase, state: 'ready', title: 'Musclog', message: '', rows: balanceRows }
          : populatedBase;
      const rendered = JSON.stringify(render(populated));
      const expected = {
        Nutrition: '987',
        NutritionCompact: '987',
        SmartCamera: platform === 'ios' ? 'barcode.viewfinder' : 'camera.png',
        Cycle: '12',
        LogFood: 'Log food',
        ActivityHeatmap: '#abcdef',
        BalanceScores: '87',
      }[name];
      assert.ok(rendered.includes(expected), `${platform}/${name} renders its populated data`);
      if (name === 'Nutrition' || name === 'NutritionCompact') {
        // iOS intentionally uses the small widget for the ring alone.
        const withMacros =
          platform === 'ios' && name === 'Nutrition'
            ? JSON.stringify(render(populated, 'systemMedium'))
            : rendered;
        assert.ok(withMacros.includes('42 g'));
        assert.ok(withMacros.includes('#abcdef'));
        assert.ok(
          !JSON.stringify(
            render({ ...populated, message: 'Refresh', calories: '—', macros: [] })
          ).includes('987')
        );
      }

      const staleFigure = {
        Nutrition: '987',
        NutritionCompact: '987',
        Cycle: '"12"',
        ActivityHeatmap: '#abcdef',
      }[name];
      if (platform === 'android' && staleFigure) {
        const nextDay = JSON.stringify(render({ ...populated, expiresAt: 1 }));
        assert.ok(rendered.includes(staleFigure), `${platform}/${name} draws today's figures`);
        assert.ok(!nextDay.includes(staleFigure), `${platform}/${name} drops expired figures`);
      }

      // Feed the runtime a cached snapshot with retired styling fields as well.
      const retro = {
        outline: '#101112',
        plate: '#212223',
        offset: 4,
        cameraFill: '#313233',
        activity: {
          activeFill: '#aabbcc',
          emptyFill: '#191919',
          cellEdge: '#111000',
          lanePlate: '#313131',
          labelFill: '#f1f2f3',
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
      assert.ok(
        styledJson.includes(expected),
        `${platform}/${name} renders its data with Plated on`
      );
      for (const oldColor of [
        retro.plate,
        retro.outline,
        retro.cameraFill,
        retro.activity.lanePlate,
        retro.activity.labelFill,
      ]) {
        assert.ok(!styledJson.includes(oldColor), `${platform}/${name} ignores ${oldColor}`);
      }

      const rootModifiers = styled.props.modifiers ?? [];
      if (platform === 'android') {
        assert.deepEqual(
          Array.from(rootModifiers, (mod) => mod.$type),
          ['fillMaxSize']
        );
        assert.equal(styled.props.contentPadding, undefined);
      } else {
        const types = Array.from(rootModifiers, (mod) => mod.$type);
        assert.equal(types.filter((type) => type === 'containerBackground').length, 1);
        assert.ok(!types.some((type) => ['border', 'shadow', 'background'].includes(type)));
      }

      if (name === 'ActivityHeatmap') {
        const families = platform === 'ios' ? ['systemSmall', 'systemMedium'] : ['systemSmall'];
        for (const family of families) {
          const styledHeatmap = JSON.stringify(
            render({ ...populated, palette: { ...populated.palette, retro } }, family)
          );
          for (const token of ['Last 30 days', 'Workouts', 'Food', retro.activity.cellEdge]) {
            assert.ok(
              styledHeatmap.includes(token),
              `${platform}/${family} heatmap renders ${token}`
            );
          }

          if (platform === 'ios') {
            // 30 days for each of the two sources, and the divider between them.
            assert.equal((styledHeatmap.match(/"type":"RoundedRectangleView"/g) ?? []).length, 61);
          }
        }
      }

      if (name === 'SmartCamera') {
        const { camera } = populated.palette;
        assert.ok(styledJson.includes(camera.fill));
        assert.ok(styledJson.includes(camera.ink));
        assert.ok(
          styledJson.includes(platform === 'ios' ? '"size":56' : '"width":64,"height":64'),
          `${platform}/${name} keeps its icon size`
        );

        const platedCamera = {
          fill: '#414243',
          ink: '#515253',
          outline: '#616263',
          plate: '#717273',
        };
        const layers = Object.fromEntries(
          ['plateEdge', 'plate', 'edge', 'face', 'markShadow', 'markEdge', 'mark'].map((layer) => [
            layer,
            `file:///shared/${layer}.png`,
          ])
        );
        const platedJson = JSON.stringify(
          render({
            ...populated,
            layers,
            palette: { ...populated.palette, camera: platedCamera },
          })
        );
        const { fill, outline, plate } = platedCamera;
        for (const color of [fill, outline, plate, '#ffffff']) {
          assert.ok(platedJson.includes(color), `${platform}/${name} draws ${color} when plated`);
        }
      }

      if (name === 'BalanceScores') {
        const scoreTiles = {
          scoreOutline: '#5a5b5c',
          scorePlate: '#6a6b6c',
          noteOutline: '#7a7b7c',
          notePlate: '#8a8b8c',
          outlineWidth: 2,
          plateOffset: 4,
        };
        const platedBalance = JSON.stringify(
          render({
            ...populated,
            palette: { ...populated.palette, retro: { ...retro, scoreTiles } },
          })
        );
        assert.ok(platedBalance.includes(scoreTiles.scoreOutline));
        if (platform === 'ios') {
          assert.ok(platedBalance.includes(scoreTiles.notePlate));
        } else {
          const card = {
            fill: '#9a9b9c',
            outline: '#aaabac',
            plate: '#babbbc',
            outlineWidth: 2,
            plateOffset: 6,
          };
          const sticker = { uri: 'file:///shared/sticker.png', width: 44, height: 37 };
          const framed = render({
            ...populated,
            rows: populated.rows.map((row) => ({ ...row, sticker })),
            palette: { ...populated.palette, retro: { ...retro, scoreTiles, card } },
          });
          const framedJson = JSON.stringify(framed);
          assert.equal(framed.props.colors.containerColor, '#00000000');
          for (const token of [card.fill, card.outline, card.plate, sticker.uri]) {
            assert.ok(framedJson.includes(token), `${platform}/${name} draws ${token}`);
          }
        }

        assert.ok(platedBalance.includes('Log food to see'));
      }

      if (platform === 'ios' && name === 'Nutrition') {
        const styledMedium = JSON.stringify(
          render({ ...populated, palette: { ...populated.palette, retro } }, 'systemMedium')
        );
        assert.ok(styledMedium.includes('42 g'));
        assert.ok(!styledMedium.includes(retro.outline));
      }

      const shortcut = name === 'SmartCamera' || name === 'LogFood';
      if (platform === 'android' && !shortcut) {
        const card = {
          fill: '#9a9b9c',
          outline: '#aaabac',
          plate: '#babbbc',
          outlineWidth: 2,
          plateOffset: 6,
        };
        const carded = render({
          ...populated,
          palette: { ...populated.palette, retro: { ...retro, card } },
        });
        assert.equal(carded.props.colors.containerColor, '#00000000');
        for (const token of [card.fill, card.outline, card.plate]) {
          assert.ok(JSON.stringify(carded).includes(token), `${platform}/${name} draws ${token}`);
        }
      }

      if (name !== 'BalanceScores') {
        const { scoreTiles: _scoreTiles, ...earlierPalette } = populated.palette;
        assert.ok(
          JSON.stringify(render({ ...populated, palette: earlierPalette })).includes(expected),
          `${platform}/${name} renders a snapshot without sticker colours`
        );
      }

      console.log(
        `Verified ${platform}/${name}: initial, populated, and content-only Plated rendering`
      );
    }
  }
} finally {
  fs.rmSync(temporary, { recursive: true, force: true });
}
