"use strict";(self.rspackChunkwebsite=self.rspackChunkwebsite||[]).push([["wq"],{oQ(e,t,r){r.N(t);var s=r.r("X1"),i=r.r("l4");function n(e){let t={a:"a",code:"code",h1:"h1",h2:"h2",li:"li",p:"p",ul:"ul",...i.R(),...e.components};return(0,s.jsxs)(s.Fragment,{children:[(0,s.jsxs)(t.h1,{id:"faq",children:[(0,s.jsx)(t.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#faq",children:"#"}),"FAQ"]}),`
`,(0,s.jsxs)(t.h2,{id:"can-i-test-the-native-features-of-react-native-apps",children:[(0,s.jsx)(t.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#can-i-test-the-native-features-of-react-native-apps",children:"#"}),"Can I test the native features of React Native apps?"]}),`
`,(0,s.jsx)(t.p,{children:"Short answer: no."}),`
`,(0,s.jsx)(t.p,{children:`React Native Testing Library does not provide an entire React Native runtime since that would require running on a physical device
or iOS simulator/Android emulator to provision the underlying OS and platform APIs.`}),`
`,(0,s.jsxs)(t.p,{children:[`Instead of using React Native renderer, it simulates only the JavaScript part of its runtime
using `,(0,s.jsx)(t.a,{href:"https://reactjs.org/docs/test-renderer.html",rel:"noopener noreferrer",target:"_blank",children:"React Test Renderer"}),` while providing queries
and event APIs (`,(0,s.jsx)(t.a,{href:"/12.x/docs/api/events/user-event.html",children:"User Event"}),", ",(0,s.jsx)(t.a,{href:"/12.x/docs/api/events/fire-event.html",children:"Fire Event"}),") that mimicking certain behaviors from the actual runtime."]}),`
`,(0,s.jsxs)(t.p,{children:["You can learn more about our testing environment ",(0,s.jsx)(t.a,{href:"/12.x/docs/advanced/testing-env.html",children:"here"}),"."]}),`
`,(0,s.jsx)(t.p,{children:"This approach has specific benefits and shortfalls. On the positive side:"}),`
`,(0,s.jsxs)(t.ul,{children:[`
`,(0,s.jsx)(t.li,{children:"it allows testing most of the logic of regular React Native apps"}),`
`,(0,s.jsx)(t.li,{children:"it allows running tests on any OS supported by Jest or other test runners, e.g., on CI"}),`
`,(0,s.jsx)(t.li,{children:"it uses much less resources than full runtime simulation"}),`
`,(0,s.jsx)(t.li,{children:"you can use Jest fake timers"}),`
`]}),`
`,(0,s.jsx)(t.p,{children:"On the negative side:"}),`
`,(0,s.jsxs)(t.ul,{children:[`
`,(0,s.jsx)(t.li,{children:"you cannot test native features"}),`
`,(0,s.jsx)(t.li,{children:"it might not perfectly simulate certain JavaScript features, but we are working on it"}),`
`]}),`
`,(0,s.jsxs)(t.p,{children:["The ",(0,s.jsx)(t.a,{href:"/12.x/docs/api/events/user-event.html",children:"User Event interactions"})," solve some of the simulation issues, as they offer more realistic event handling than the basic ",(0,s.jsx)(t.a,{href:"/12.x/docs/api/events/fire-event.html",children:"Fire Event API"}),"."]}),`
`,(0,s.jsxs)(t.h2,{id:"should-i-usemigrate-to-screen-queries",children:[(0,s.jsx)(t.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#should-i-usemigrate-to-screen-queries",children:"#"}),"Should I use/migrate to ",(0,s.jsx)(t.code,{children:"screen"})," queries?"]}),`
`,(0,s.jsxs)(t.p,{children:["There is no need to migrate existing test code to use ",(0,s.jsx)(t.code,{children:"screen"}),`-bases queries. You can still use
queries and other functions returned by `,(0,s.jsx)(t.code,{children:"render"}),". The ",(0,s.jsx)(t.code,{children:"screen"})," object captures the latest ",(0,s.jsx)(t.code,{children:"render"})," result."]}),`
`,(0,s.jsxs)(t.p,{children:["For new code, you are encouraged to use ",(0,s.jsx)(t.code,{children:"screen"})," as there are some good reasons for that, which are described in ",(0,s.jsx)(t.a,{href:"https://kentcdodds.com/blog/common-mistakes-with-react-testing-library#not-using-screen",rel:"noopener noreferrer",target:"_blank",children:"this article"})," by Kent C. Dodds."]}),`
`,(0,s.jsxs)(t.h2,{id:"should-i-usemigrate-to-user-event-interactions",children:[(0,s.jsx)(t.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#should-i-usemigrate-to-user-event-interactions",children:"#"}),"Should I use/migrate to User Event interactions?"]}),`
`,(0,s.jsxs)(t.p,{children:["We encourage you to migrate existing tests to use the ",(0,s.jsx)(t.a,{href:"/12.x/docs/api/events/user-event.html",children:"User Event interactions"}),", which offer more realistic event handling than the basic ",(0,s.jsx)(t.a,{href:"/12.x/docs/api/events/fire-event.html",children:"Fire Event API"}),". Hence, it will provide more confidence in the quality of your code."]})]})}function a(){let e=arguments.length>0&&void 0!==arguments[0]?arguments[0]:{},{wrapper:t}={...i.R(),...e.components};return t?(0,s.jsx)(t,{...e,children:(0,s.jsx)(n,{...e})}):n(e)}a.__RSPRESS_PAGE_META={},a.__RSPRESS_PAGE_META["12.x%2Fdocs%2Fguides%2Ffaq.mdx"]={toc:[{id:"can-i-test-the-native-features-of-react-native-apps",text:"Can I test the native features of React Native apps?",depth:2},{id:"should-i-usemigrate-to-screen-queries",text:"Should I use/migrate to `screen` queries?",depth:2},{id:"should-i-usemigrate-to-user-event-interactions",text:"Should I use/migrate to User Event interactions?",depth:2}],title:"FAQ",headingTitle:"FAQ",frontmatter:{}},r.d(t,{},{default:a})}}]);