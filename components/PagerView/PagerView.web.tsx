import { animated, config, useSpring } from '@react-spring/web';
import {
  forwardRef,
  ReactNode,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { View } from 'react-native';

import type { PagerViewRef } from './types';

export interface PagerViewProps {
  children: ReactNode;
  initialPage?: number;
  onPageSelected?: (e: { nativeEvent: { position: number } }) => void;
  scrollEnabled?: boolean;
  overdrag?: boolean;
  style?: any;
}

export type { PagerViewRef };

export const PagerView = forwardRef<PagerViewRef, PagerViewProps>(
  ({ children, initialPage = 0, onPageSelected, style }, ref) => {
    const [currentPage, setCurrentPage] = useState(initialPage);
    const previousPageRef = useRef(initialPage);
    const childrenArray = Array.isArray(children) ? children : [children];
    const totalPages = childrenArray.length;

    const getTranslateX = useCallback(
      (pageIndex: number) => -(pageIndex * (100 / totalPages)),
      [totalPages]
    );

    const [springProps, api] = useSpring(() => ({
      x: getTranslateX(initialPage),
      config: config.gentle,
      onRest: () => {
        if (onPageSelected && currentPage !== previousPageRef.current) {
          onPageSelected({ nativeEvent: { position: currentPage } });
        }

        previousPageRef.current = currentPage;
      },
    }));

    useEffect(() => {
      const translateX = getTranslateX(currentPage);
      api.start({
        x: translateX,
        config: config.gentle,
      });
    }, [currentPage, api, totalPages, getTranslateX]);

    useImperativeHandle(ref, () => ({
      setPage: (page: number) => {
        const validPage = Math.max(0, Math.min(page, totalPages - 1));
        if (validPage !== currentPage) {
          setCurrentPage(validPage);
        }
      },
    }));

    useEffect(() => {
      if (
        onPageSelected &&
        currentPage === initialPage &&
        currentPage === previousPageRef.current
      ) {
        // eslint-disable-next-line react-you-might-not-need-an-effect/no-pass-live-state-to-parent -- reports the initial page to onPageSelected once it settles, including on mount; the public onPageSelected prop has this contract
        onPageSelected({ nativeEvent: { position: currentPage } });
      }
    }, [currentPage, initialPage, onPageSelected]);

    const AnimatedDiv = animated.div;

    return (
      <View
        style={[
          style,
          {
            overflow: 'hidden',
            position: 'relative',
          },
        ]}
      >
        <AnimatedDiv
          style={{
            display: 'flex',
            flexDirection: 'row',
            width: `${totalPages * 100}%`,
            transform: springProps.x.to((x) => `translateX(${x}%)`),
          }}
        >
          {childrenArray.map((child, index) => (
            <View
              key={index}
              style={{
                width: `${100 / totalPages}%`,
                flexShrink: 0,
              }}
            >
              {child}
            </View>
          ))}
        </AnimatedDiv>
      </View>
    );
  }
);
